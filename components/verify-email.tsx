
"use client";

import { useEffect, useState } from "react";
import { authClient } from "@serverpulse/shared";
import { useRouter, useSearchParams } from "next/navigation";

const button =
    "w-full rounded-lg bg-primary px-4 py-3 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50";

const link =
    "font-medium text-brand-accent hover:underline";

export function VerifyEmail() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const email = searchParams.get("email") ?? "";

    const [cooldown, setCooldown] = useState(0);
    const [isSending, setIsSending] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    // Countdown timer
    useEffect(() => {
        if (cooldown <= 0) return;

        const timer = setTimeout(() => {
            setCooldown((current) => current - 1);
        }, 1000);

        return () => clearTimeout(timer);
    }, [cooldown]);

    async function resendEmail() {
        if (!email || cooldown > 0 || isSending) return;

        setIsSending(true);
        setMessage("");
        setError("");

        try {
            const { error } = await authClient.sendVerificationEmail({
                email,
                callbackURL: "/app",
            });

            if (error) {
                setError(error.message || "Unable to send verification email.");
                return;
            }

            setMessage("Verification email sent successfully.");
            setCooldown(30);
        } catch {
            setError("Something went wrong. Please try again.");
        } finally {
            setIsSending(false);
        }
    }

    return (
        <div className="w-full max-w-md">

            {/* Logo */}
            <div className="mb-8 flex justify-center">
                <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
                    <p>SPLink</p>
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
                        >
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <path d="m3 7 9 6 9-6" />
                        </svg>
                    </div>
                </div>

                <div className="mb-7 text-center">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Check your inbox
                    </h1>

                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        We've sent a verification link to your email address.
                        Click the link to activate your ServerPulse account.
                    </p>
                </div>

                <div className="mb-6 rounded-lg border border-border bg-muted/50 px-4 py-3 text-center">
                    <p className="break-all text-sm font-semibold">
                        {email || "No email address provided"}
                    </p>
                </div>

                {error && (
                    <div
                        role="alert"
                        className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
                    >
                        {error}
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

                <button
                    type="button"
                    onClick={resendEmail}
                    disabled={!email || cooldown > 0 || isSending}
                    className={button}
                >
                    {isSending
                        ? "Sending..."
                        : cooldown > 0
                            ? `Resend in ${cooldown}s`
                            : "Resend verification email"}
                </button>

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
