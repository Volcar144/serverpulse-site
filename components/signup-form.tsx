"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { SiDiscord } from "@icons-pack/react-simple-icons";
import { authClient } from "@serverpulse/shared";
import { useRouter } from "next/navigation";

const socialButton =
    "flex w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-card px-4 py-3 text-[15px] font-semibold text-foreground transition-colors hover:bg-muted active:scale-[0.99]";

const input =
    "w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-4 focus:ring-ring/20";

const label = "mb-1.5 block text-[13px] font-semibold";

const link = "font-medium text-brand-accent hover:underline";

// Validation schema
const signupSchema = z.object({
    name: z.string().trim().min(1, "Name is required."),
    email: z.string().email("Please enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
}).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
});

type SignupFormValues = z.infer<typeof signupSchema>;

export function SignupForm() {
    const router = useRouter();
    const [showNotice, setShowNotice] = useState(false);

    const {
        register,
        handleSubmit,
        setError,
        clearErrors,
        formState: { errors, isSubmitting },
    } = useForm<SignupFormValues>({
        resolver: zodResolver(signupSchema),
        defaultValues: {
            name: "",
            email: "",
            password: "",
            confirmPassword: "",
        },
    });

    async function onSubmit(data: SignupFormValues) {
        clearErrors("root.server");

        try {
            const { error } = await authClient.signUp.email({
                name: data.name,
                email: data.email,
                password: data.password,
                callbackURL: `/auth/verify?email=${encodeURIComponent(data.email)}`,
            });

            if (error) {
                setError("root.server", {
                    type: "server",
                    message: error.message || "Something went wrong. Please try again.",
                });

                return;
            }

            router.push(`/auth/verify?email=${encodeURIComponent(data.email)}`);
        } catch {
            setError("root.server", {
                type: "server",
                message: "Unable to connect. Please try again.",
            });
        }
    }

    return (
        <>
            <div className="mt-7 grid gap-2.5">
                <button
                    type="button"
                    onClick={() => setShowNotice(true)}
                    className={socialButton}
                >
                    <MicrosoftIcon />
                    Continue with Microsoft
                </button>

                <button
                    type="button"
                    onClick={() => setShowNotice(true)}
                    className={socialButton}
                >
                    <SiDiscord />
                    Continue with Discord
                </button>
            </div>

            {showNotice && (
                <p className="mt-3 text-center text-sm text-muted-foreground">
                    Social authentication is not available yet.
                </p>
            )}

            <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-[0.6px] text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                or
            </div>

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
                {/* Name */}
                <div className="mb-4">
                    <label htmlFor="name" className={label}>
                        Name
                    </label>

                    <input
                        id="name"
                        type="text"
                        placeholder="Your name"
                        autoComplete="name"
                        className={input}
                        {...register("name")}
                    />

                    {errors.name && (
                        <p className="mt-1.5 text-xs text-destructive" role="alert">
                            {errors.name.message}
                        </p>
                    )}
                </div>

                {/* Email */}
                <div className="mb-4">
                    <label htmlFor="email" className={label}>
                        Email
                    </label>

                    <input
                        id="email"
                        type="email"
                        placeholder="example@example.com"
                        autoComplete="email"
                        className={input}
                        {...register("email")}
                    />

                    {errors.email && (
                        <p className="mt-1.5 text-xs text-destructive" role="alert">
                            {errors.email.message}
                        </p>
                    )}
                </div>

                {/* Password */}
                <div className="mb-4">
                    <label htmlFor="password" className={label}>
                        Password
                    </label>

                    <input
                        id="password"
                        type="password"
                        placeholder="Create a password"
                        autoComplete="new-password"
                        className={input}
                        {...register("password")}
                    />

                    {errors.password && (
                        <p className="mt-1.5 text-xs text-destructive" role="alert">
                            {errors.password.message}
                        </p>
                    )}
                </div>

                {/* Confirm password */}
                <div className="mb-4">
                    <label htmlFor="confirmPassword" className={label}>
                        Confirm password
                    </label>

                    <input
                        id="confirmPassword"
                        type="password"
                        placeholder="Confirm your password"
                        autoComplete="new-password"
                        className={input}
                        {...register("confirmPassword")}
                    />

                    {errors.confirmPassword && (
                        <p className="mt-1.5 text-xs text-destructive" role="alert">
                            {errors.confirmPassword.message}
                        </p>
                    )}
                </div>

                {/* Server errors */}
                {errors.root?.server && (
                    <div
                        role="alert"
                        className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
                    >
                        {errors.root.server.message}
                    </div>
                )}

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full rounded-lg bg-primary px-4 py-3 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {isSubmitting ? "Creating account..." : "Create account"}
                </button>
            </form>

            <p className="mt-7 text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <a href="/auth/login" className={link}>
                    Sign in
                </a>
            </p>
        </>
    );
}

function MicrosoftIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <rect width="7" height="7" fill="#f25022" />
            <rect x="9" width="7" height="7" fill="#7fba00" />
            <rect y="9" width="7" height="7" fill="#00a4ef" />
            <rect x="9" y="9" width="7" height="7" fill="#ffb900" />
        </svg>
    );
}
