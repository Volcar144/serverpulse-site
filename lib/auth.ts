import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "@/prisma/db";
import { passkey } from "@better-auth/passkey";
import { organization } from "better-auth/plugins";
import { ac, owner, admin, member } from "@serverpulse/shared";
import { sendPasswordResetEmail, sendVerificationEmail, sendOrganizationInvitationEmail } from "@/lib/send-mail.ts";
import { env } from "@/lib/env"
import { waitUntil } from "@vercel/functions";


const prisma = db;
export const auth = betterAuth({
    database: prismaAdapter(prisma, {
        provider: "postgresql", // or "mysql", "postgresql", ...etc
    }),
    user: {
        additionalFields: {
            selectedPlan: {
                type: ["free", "pro", "enterprise"],
                required: false,
                defaultValue: "free",
            },
            birthDate: {
                type: "date",
                required: false,
            },
        },
    },
    emailAndPassword: {
        enabled: true,
        requireEmailVerification: true,
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: async ({user, url, token}, request) => {
            waitUntil(sendPasswordResetEmail({
                to: user.email,
                name: user.name,
                resetUrl: url,
                expiresIn: "1 hour",
            }))
        },
    },
    emailVerification: {
        sendOnSignUp: true,
        autoSignInAfterVerification: true,
        sendVerificationEmail: async ({ user, url }) => {
            waitUntil(sendVerificationEmail({
                name: user.name,
                to: user.email,
                verifyUrl: url,
                expiresIn: "10 minutes"
            }))
        },
        sendOnSignIn:true
    },
    socialProviders: {
        github: {
            clientId: process.env.GITHUB_CLIENT_ID as string,
            clientSecret: process.env.GITHUB_CLIENT_SECRET as string,
        },
        microsoft: {
            clientId: process.env.MICROSOFT_CLIENT_ID as string,
            clientSecret: process.env.MICROSOFT_CLIENT_SECRET as string,
            // Optional
            tenantId: 'common',
            authority: "https://login.microsoftonline.com", // Authentication authority URL
            prompt: "select_account", // Forces account selection
        },
    },
    plugins: [
        passkey(),
        organization({
            ac: ac as any,
            roles: { owner, admin, member } as any,
            allowUserToCreateOrganization: true,
            requireEmailVerificationOnInvitation: true,
            sendInvitationEmail: async (data) => {
                const inviteLink = `${env.NEXT_PUBLIC_APP_URL}/accept-invitation/${data.id}`;
                waitUntil(sendOrganizationInvitationEmail({
                    to: data.email,
                    organizationName: data.organization.name,
                    inviterName: data.inviter.user.name,
                    inviteLink,
                }));
            },
            organizationHooks: {
                beforeDeleteOrganization: async ({ organization }) => {
                    const count = await db.server.count({ where: { organizationId: organization.id } });
                    if (count > 0) {
                        throw new Error("Cannot delete organisation while servers exist");
                    }
                },
                beforeRemoveMember: async ({ member, organization }) => {
                    if (member.role === "owner") {
                        const owners = await db.member.count({ where: { organizationId: organization.id, role: "owner" } });
                        if (owners <= 1) throw new Error("Cannot remove the last owner");
                    }
                },
                beforeUpdateMemberRole: async ({ member, newRole, organization }) => {
                    if (member.role === "owner" && newRole !== "owner") {
                        const owners = await db.member.count({ where: { organizationId: organization.id, role: "owner" } });
                        if (owners <= 1) throw new Error("Cannot demote the last owner");
                    }
                },
                beforeCreateOrganization: async ({ organization }) => {
                    const base = (organization.name || "org").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "org";
                    const slug = `${base}-${Math.random().toString(36).slice(2, 8)}`;
                    return { data: { ...organization, slug } };
                },
            },
        }),
    ],
    databaseHooks: {
        user: {
            create: {
                after: async (user) => {
                    try {
                        await auth.api.createOrganization({
                            body: {
                                name: user.name || user.email,
                                slug: `personal-${Math.random().toString(36).slice(2, 10)}`,
                                userId: user.id,
                            },
                        });
                    } catch (e) {
                        console.error("failed to create personal org", e);
                    }
                },
            },
        },
        session: {
            create: {
                before: async (session) => {
                    try {
                        const membership = await db.member.findFirst({
                            where: { userId: session.userId },
                            orderBy: { createdAt: "asc" },
                        });
                        if (membership) {
                            return { data: { ...session, activeOrganizationId: membership.organizationId } };
                        }
                    } catch (e) {
                        console.error("failed to set active org", e);
                    }
                    return { data: session };
                },
            },
        },
    }
});