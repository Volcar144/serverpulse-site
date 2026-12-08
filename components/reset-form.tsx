"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";

import { authClient } from "@serverpulse/shared";
import { Input } from "@/components/ui/input";

const SIGN_IN_PATH = "/auth/login";
const RESET_PAGE_PATH = "/auth/reset-password";

const RESEND_COOLDOWN_SECONDS = 60;
const MIN_PASSWORD_LENGTH = 8;

const button =
    "w-full rounded-lg bg-primary px-4 py-3 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50";

const link = "font-medium text-brand-accent hover:underline";

const inputClass =
    "mb-4 rounded-lg border border-border bg-muted/50 px-4 py-3 text-center";

const labelClass = "mt-2 block text-sm text-secondary-foreground";

/**
 * Two steps in one component:
 *  1. No token in the URL: ask for an email and send a reset link.
 *  2. ?token=... in the URL (the user clicked the link): choose a new password.
 */
export function ResetPassword() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const token = searchParams.get("token") ?? "";
    const linkInvalid = searchParams.get("error") === "INVALID_TOKEN";
    const settingNewPassword = Boolean(token) && !linkInvalid;

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [cooldown, setCooldown] = useState(0);
    const [isSending, setIsSending] = useState(false);
    const [done, setDone] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const shownError =
        error ||
        (linkInvalid
            ? "This reset link is invalid, has expired, or has already been used. Request a new one below."
            : "");

    useEffect(() => {
        if (cooldown <= 0) return;
        const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
        return () => clearTimeout(id);
    }, [cooldown]);

    async function requestLink(e: FormEvent) {
        e.preventDefault();
        if (isSending || cooldown > 0 || !email.trim()) return;

        setError("");
        setMessage("");
        setIsSending(true);

        try {
            const result = await authClient.requestPasswordReset({
                email: email.trim(),
                redirectTo: RESET_PAGE_PATH,
            });

            if (result.error) {
                setError("We couldn't send the email. Please try again in a moment.");
                return;
            }

            setMessage("If an account exists for that email, a reset link is on its way.");
            setCooldown(RESEND_COOLDOWN_SECONDS);
        } catch {
            setError("Network error. Check your connection and try again.");
        } finally {
            setIsSending(false);
        }
    }

    async function submitNewPassword(e: FormEvent) {
        e.preventDefault();
        if (isSending) return;

        setError("");

        if (password.length < MIN_PASSWORD_LENGTH) {
            setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
            return;
        }
        if (password !== confirm) {
            setError("Passwords don't match.");
            return;
        }

        setIsSending(true);

        try {
            const result = await authClient.resetPassword({
                newPassword: password,
                token,
            });

            if (result.error) {
                setError("This link is invalid or has expired. Request a new one.");
                return;
            }

            setDone(true);
        } catch {
            setError("Network error. Check your connection and try again.");
        } finally {
            setIsSending(false);
        }
    }

    const heading = done
        ? "Password updated"
        : settingNewPassword
            ? "Choose a new password"
            : "Enter your email";

    const subheading = done
        ? "You can now sign in with your new password."
        : settingNewPassword
            ? "Pick something you haven't used before."
            : "We will send a reset link to the email below if you have an account with us.";

    return (
        <div className="w-full max-w-md">
            {/* Logo */}
            <div className="mb-4 flex items-center justify-center">
                <div className="flex size-50 items-center justify-center">
                    <Image src="/Server.svg" width={1024} height={512} alt="Logo" />
                </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-7 shadow-xl sm:p-9">
                <div className="mb-6 flex justify-center">
                    <div className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <svg
                            width="32"
                            height="32"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            {settingNewPassword || done ? (
                                <>
                                    <rect x="4" y="11" width="16" height="10" rx="2" />
                                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                                </>
                            ) : (
                                <>
                                    <rect x="3" y="5" width="18" height="14" rx="2" />
                                    <path d="m3 7 9 6 9-6" />
                                </>
                            )}
                        </svg>
                    </div>
                </div>

                <div className="mb-7 text-center">
                    <h1 className="text-2xl font-bold tracking-tight">{heading}</h1>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {subheading}
                    </p>
                </div>

                {shownError && (
                    <div
                        role="alert"
                        className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
                    >
                        {shownError}
                    </div>
                )}

                {message && (
                    <div
                        role="status"
                        className="mb-4 rounded-lg border border-green-500/30 bg-green-500/10 px-3.5 py-3 text-sm text-green-600"
                    >
                        {message}
                    </div>
                )}

                {done && (
                    <button
                        type="button"
                        onClick={() => router.push(SIGN_IN_PATH)}
                        className={button}
                    >
                        Continue to sign in
                    </button>
                )}

                {!done && settingNewPassword && (
                    <form onSubmit={submitNewPassword}>
                        <label htmlFor="new-password" className={labelClass}>
                            New password
                        </label>
                        <Input
                            id="new-password"
                            type="password"
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={inputClass}
                            placeholder="Enter new password..."
                            required
                        />

                        <label htmlFor="confirm-password" className={labelClass}>
                            Confirm password
                        </label>
                        <Input
                            id="confirm-password"
                            type="password"
                            autoComplete="new-password"
                            value={confirm}
                            onChange={(e) => setConfirm(e.target.value)}
                            className={`${inputClass} mb-6`}
                            placeholder="Repeat new password..."
                            required
                        />

                        <button
                            type="submit"
                            disabled={!password || !confirm || isSending}
                            className={button}
                        >
                            {isSending ? "Saving..." : "Set new password"}
                        </button>

                        <div className="mt-6 text-center">
                            <button
                                type="button"
                                onClick={() => router.replace(RESET_PAGE_PATH)}
                                className={`text-sm ${link}`}
                            >
                                Need a new link?
                            </button>
                        </div>
                    </form>
                )}

                {/* Step 1: request a link */}
                {!done && !settingNewPassword && (
                    <form onSubmit={requestLink}>
                        <label htmlFor="email" className={labelClass}>
                            Email
                        </label>
                        <Input
                            id="email"
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className={`${inputClass} mb-6`}
                            placeholder="Enter email here..."
                            required
                        />

                        <button
                            type="submit"
                            disabled={!email.trim() || cooldown > 0 || isSending}
                            className={button}
                        >
                            {isSending
                                ? "Sending..."
                                : cooldown > 0
                                    ? `Resend in ${cooldown}s`
                                    : message
                                        ? "Resend reset link"
                                        : "Send reset link"}
                        </button>

                        <div className="mt-6 text-center">
                            <button
                                type="button"
                                onClick={() => router.push(SIGN_IN_PATH)}
                                className={`text-sm ${link}`}
                            >
                                Back to sign in
                            </button>
                        </div>
                    </form>
                )}
            </div>

            {!done && !settingNewPassword && (
                <p className="mt-6 text-center text-xs text-muted-foreground">
                    Didn&apos;t receive the email? Check your spam folder.
                </p>
            )}
        </div>
    );
}