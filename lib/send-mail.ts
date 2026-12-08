/**
 * mail.ts (server only)
 *
 * Sends email through Mailtrap's SMTP service with nodemailer.
 * Config comes from env.ts (validated at startup), so nothing is hard-coded and
 * the token never appears in source control.
 *
 *   npm i nodemailer
 *   npm i -D @types/nodemailer
 *
 * Usage:
 *   await sendMail({ to: "a@b.com", subject: "Hi", text: "Hello" });
 *   await sendVerificationEmail({ to: user.email, name: user.name, verifyUrl });
 *
 * Failures throw a non-user-facing AppError (500) with the SMTP error kept as
 * `cause`, so routes using route()/withErrorHandling log it and the client only
 * sees a generic message.
 *
 * Check delivery in the Mailtrap dashboard: https://mailtrap.io/sending/email_logs
 */

import nodemailer, { type Transporter } from "nodemailer";
import {
    resetEmailHtml,
    resetEmailText,
    verifyEmailHtml,
    verifyEmailText,
} from "./email-templates";
import { env } from "./env";
import { badRequest, internal } from "@serverpulse/shared";

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

let transport: Transporter | undefined;

/** Created on first use, then reused (keeps one set of connections per process). */
function getTransport(): Transporter {
    transport ??= nodemailer.createTransport({
        host: env.MAILTRAP_HOST,
        port: env.MAILTRAP_PORT,
        secure: env.MAILTRAP_PORT === 465, // 587 upgrades with STARTTLS
        auth: {
            user: "api", // Mailtrap's SMTP username is always the literal "api"
            pass: env.MAILTRAP_API_TOKEN,
        },
    });
    return transport;
}

/* ------------------------------------------------------------------ */
/* Sending                                                             */
/* ------------------------------------------------------------------ */

export interface MailInput {
    to: string | string[];
    subject: string;
    /** Always send a plain-text part; it helps deliverability. */
    text: string;
    html?: string;
    replyTo?: string;
    /** Defaults to MAIL_FROM. Must be on a domain verified in Mailtrap. */
    from?: string;
}

export async function sendMail(input: MailInput): Promise<{ messageId: string }> {
    try {
        const info = await getTransport().sendMail({
            from: input.from ?? env.MAIL_FROM,
            to: input.to,
            subject: input.subject,
            text: input.text,
            html: input.html,
            replyTo: input.replyTo,
        });
        return { messageId: info.messageId };
    } catch (e) {
        throw internal("Failed to send email", { cause: e });
    }
}

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const escapeHtml = (value: string) =>
    value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

/** Replace {{placeholders}}. Throws if the template uses one you didn't supply. */
function render(template: string, vars: Record<string, string>, escape: boolean): string {
    const missing = new Set<string>();
    const out = template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, key: string) => {
        if (!(key in vars)) {
            missing.add(key);
            return "";
        }
        return escape ? escapeHtml(vars[key]) : vars[key];
    });
    if (missing.size > 0) {
        throw internal(`Email template is missing values: ${[...missing].join(", ")}`);
    }
    return out;
}

/** "Name <a@b.com>" -> "a@b.com" */
const addressOnly = (from: string) => from.match(/<([^>]+)>/)?.[1] ?? from;

/* ------------------------------------------------------------------ */
/* Verification email                                                  */
/* ------------------------------------------------------------------ */

export interface VerificationEmailInput {
    to: string;
    name: string;
    /** The full link the user clicks, including its token. */
    verifyUrl: string;
    /** Shown in the email, e.g. "24 hours". Should match your token's real lifetime. */
    expiresIn?: string;
}

export async function sendVerificationEmail(input: VerificationEmailInput) {
    // Only ever put http(s) links in an email button.
    let url: URL;
    try {
        url = new URL(input.verifyUrl);
    } catch {
        throw badRequest("Invalid verification link", { userFacing: false });
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw badRequest("Invalid verification link", { userFacing: false });
    }

    const vars = {
        app_name: env.APP_NAME,
        name: input.name,
        verify_url: url.toString(),
        expires_in: input.expiresIn ?? "24 hours",
        support_email: addressOnly(env.MAIL_FROM),
        logo_url: `${env.NEXT_PUBLIC_APP_URL}/email-logo.png`,
    };

    return sendMail({
        to: input.to,
        subject: `Verify your email for ${env.APP_NAME}`,
        html: render(verifyEmailHtml, vars, true),
        text: render(verifyEmailText, vars, false),
    });
}

/* ------------------------------------------------------------------ */
/* Password reset email                                                */
/* ------------------------------------------------------------------ */

export interface OrganizationInvitationEmailInput {
    to: string;
    organizationName: string;
    inviterName: string;
    inviteLink: string;
    expiresIn?: string;
}

export async function sendOrganizationInvitationEmail(input: OrganizationInvitationEmailInput) {
    const vars = {
        app_name: env.APP_NAME,
        organization_name: input.organizationName,
        inviter_name: input.inviterName,
        invite_url: input.inviteLink,
        expires_in: input.expiresIn ?? "7 days",
        support_email: addressOnly(env.MAIL_FROM),
    };

    const html = `<!DOCTYPE html><html><body style="font-family:sans-serif">
        <h1>You're invited to ${vars.organization_name}</h1>
        <p>${vars.inviter_name} invited you to join ${vars.organization_name} on ${vars.app_name}.</p>
        <p><a href="${vars.invite_url}">Accept invitation</a></p>
        <p>This invitation expires in ${vars.expires_in}.</p>
        <p>Questions? Contact ${vars.support_email}</p>
    </body></html>`;

    const text = `You're invited to ${vars.organization_name}\n\n${vars.inviter_name} invited you to join ${vars.organization_name} on ${vars.app_name}.\n\nAccept: ${vars.invite_url}\n\nExpires in ${vars.expires_in}.\n\nQuestions? ${vars.support_email}`;

    return sendMail({ to: input.to, subject: `Invitation to join ${vars.organization_name}`, html, text });
}

export interface PasswordResetEmailInput {
    to: string;
    name: string;
    /** The full link the user clicks, including its single-use token. */
    resetUrl: string;
    /** Shown in the email, e.g. "1 hour". Should match your token's real lifetime. */
    expiresIn?: string;
}

export async function sendPasswordResetEmail(input: PasswordResetEmailInput) {
    let url: URL;
    try {
        url = new URL(input.resetUrl);
    } catch {
        throw badRequest("Invalid reset link", { userFacing: false });
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw badRequest("Invalid reset link", { userFacing: false });
    }

    const vars = {
        app_name: env.APP_NAME,
        name: input.name,
        reset_url: url.toString(),
        expires_in: input.expiresIn ?? "1 hour",
        support_email: addressOnly(env.MAIL_FROM),
        logo_url: `${env.NEXT_PUBLIC_APP_URL}/email-logo.png`,
    };

    return sendMail({
        to: input.to,
        subject: `Reset your ${env.APP_NAME} password`,
        html: render(resetEmailHtml, vars, true),
        text: render(resetEmailText, vars, false),
    });
}
