"use client";

import { Suspense, useEffect, useState } from "react";
import { authClient } from "@serverpulse/shared";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Input } from "@/components/ui/input";

const button =
    "w-full rounded-lg bg-primary px-4 py-3 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50";

const link =
    "font-medium text-brand-accent hover:underline";

export function ForgotPassword() {
    return (
        <Suspense fallback={<div className="w-full max-w-md animate-pulse rounded-2xl bg-muted p-8" />}>
            <ForgotPasswordForm />
        </Suspense>
    );
}

function ForgotPasswordForm() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const initialEmail = searchParams.get("email") ?? "";

    const [cooldown, setCooldown] = useState(0);
    const [isSending, setIsSending] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [emails, setEmails] = useState(initialEmail);

    // Countdown timer
    useEffect(() => {
        if (cooldown <= 0) return;

        const timer = setTimeout(() => {
            setCooldown((current) => Math.max(0, current - 1));
        }, 1000);

        return () => clearTimeout(timer);
    }, [cooldown]);

    async function resendEmail() {
        const trimmedEmail = emails.trim();

        if (!trimmedEmail || cooldown > 0 || isSending) return;

        setIsSending(true);
        setMessage("");
        setError("");

        try {
            const { error } = await authClient.requestPasswordReset({
                email: trimmedEmail,
                redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/reset`,
            });

            if (error) {
                setError(error.message || "Unable to send reset email.");
                return;
            }

            setMessage("Reset email sent successfully.");
            setCooldown(30);
        } catch (err) {
            console.error("Password reset error:", err);
            setError("Something went wrong. Please try again.");
        } finally {
            setIsSending(false);
        }
    }

    return (
        <div className="w-full max-w-md">

            {/* Logo */}
            <div className="mb-4 flex items-center justify-center">
                <div className="flex size-50 items-center justify-center">
                    <Image
                        src="/Server.svg"
                        width={1024}
                        height={512}
                        alt="Logo"
                        priority
                        className="object-contain"
                    />
                </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-7 shadow-xl sm:p-9">

                {/* Icon */}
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
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <path d="m3 7 9 6 9-6" />
                        </svg>
                    </div>
                </div>

                {/* Heading */}
                <div className="mb-7 text-center">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Enter your email
                    </h1>

                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        We will send a reset link to the email below if you have an account with us.
                    </p>
                </div>

                {/* Email input */}
                <label
                    htmlFor="forgot-password-email"
                    className="mb-2 block text-sm text-secondary-foreground"
                >
                    Email
                </label>

                <Input
                    id="forgot-password-email"
                    type="email"
                    autoComplete="email"
                    value={emails}
                    onChange={(e) => {
                        setEmails(e.target.value);
                        setError("");
                        setMessage("");
                    }}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && emails.trim() && cooldown === 0 && !isSending) {
                            void resendEmail();
                        }
                    }}
                    className="mb-6 rounded-lg border border-border bg-muted/50 px-4 py-3 text-center"
                    placeholder="Enter email here..."
                />

                {/* Error message */}
                {error && (
                    <div
                        role="alert"
                        className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
                    >
                        {error}
                    </div>
                )}

                {/* Success message */}
                {message && (
                    <div
                        role="status"
                        className="mb-4 rounded-lg border border-green-500/30 bg-green-500/10 px-3.5 py-3 text-sm text-green-600"
                    >
                        {message}
                    </div>
                )}

                {/* Submit button */}
                <button
                    type="button"
                    onClick={() => void resendEmail()}
                    disabled={!emails.trim() || cooldown > 0 || isSending}
                    className={button}
                >
                    {isSending
                        ? "Sending..."
                        : cooldown > 0
                            ? `Resend in ${cooldown}s`
                            : "Resend reset email"}
                </button>

                {/* Back link */}
                <div className="mt-6 text-center">
                    <button
                        type="button"
                        onClick={() => router.push("/auth/signup")}
                        className={`text-sm ${link}`}
                    >
                        Wrong email address? Go back
                    </button>
                </div>
            </div>

            <p className="mt-6 text-center text-xs text-muted-foreground">
                Didn't receive the email? Check your spam folder.
            </p>
        </div>
    );
}