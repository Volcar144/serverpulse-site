/**
 * env.ts
 *
 * Validates environment variables once, at startup, and exports a typed `env`.
 * Missing or malformed variables fail immediately with a readable list instead
 * of showing up later as a random `undefined`.
 *
 * Requires zod:  npm i zod
 *
 * Usage:
 *   import { env } from "@/lib/env";
 *   env.DATABASE_URL       // string, validated
 *
 * Reading a server-only variable from client code throws, so secrets can't
 * silently leak into (or be missing from) the browser bundle.
 *
 * Set SKIP_ENV_VALIDATION=1 to skip checks (e.g. docker builds without secrets).
 */

import { z } from "zod";

/* ------------------------------------------------------------------ */
/* 1. Declare your variables                                           */
/* ------------------------------------------------------------------ */

/** Only available on the server. */
const serverSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().url(),
    BETTER_AUTH_SECRET: z.string(),
    BETTER_AUTH_URL: z.string().url(),
    MICROSOFT_CLIENT_ID: z.string(),
    MICROSOFT_CLIENT_SECRET: z.string(),
    UPSTASH_REDIS_REST_URL: z.string().url(),
    UPSTASH_REDIS_REST_TOKEN: z.string(),
    DIRECT_URL: z.string().url(),
    IMAGE_DEFAULT_URL: z.string().url(),
    IMAGE_DEFAULT_URL_DARK: z.string().url(),
    MAILTRAP_API_TOKEN: z.string().min(1),
    MAILTRAP_HOST: z.string().default("live.smtp.mailtrap.io"),
    MAILTRAP_PORT: z.coerce.number().int().default(587),
    MAIL_FROM: z.string().min(3),
    APP_NAME: z.string().min(1).default("My App"),
});

/** Safe for the browser. Must start with NEXT_PUBLIC_ in Next.js. */
const clientSchema = z.object({
    NEXT_PUBLIC_APP_URL: z.string().url()
});

/**
 * Next.js only inlines NEXT_PUBLIC_ variables it can see written out literally,
 * so every client variable has to be listed here by hand.
 */
const clientRuntime = {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
};

/* ------------------------------------------------------------------ */
/* 2. Validation (no need to edit below)                               */
/* ------------------------------------------------------------------ */

type ServerEnv = z.infer<typeof serverSchema>;
type ClientEnv = z.infer<typeof clientSchema>;

const isServer = typeof window === "undefined";

function dropEmpty(input: Record<string, string | undefined>) {
    return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== ""));
}

function validate(): Record<string, unknown> {
    const schema = isServer
        ? z.object({ ...serverSchema.shape, ...clientSchema.shape })
        : clientSchema;

    const input = dropEmpty(isServer ? { ...process.env, ...clientRuntime } : clientRuntime);
    const result = schema.safeParse(input);

    if (!result.success) {
        const lines = result.error.issues.map((issue: { path: any[]; message: any; }) => `  - ${issue.path.join(".")}: ${issue.message}`);
        throw new Error(`Invalid environment variables:\n${lines.join("\n")}`);
    }
    return result.data;
}

const values: Record<string, unknown> = process.env.SKIP_ENV_VALIDATION
    ? { ...process.env, ...clientRuntime }
    : validate();

const serverKeys = new Set(Object.keys(serverSchema.shape));

export const env = new Proxy(values, {
    get(target, prop) {
        if (!isServer && typeof prop === "string" && serverKeys.has(prop)) {
            throw new Error(`Tried to read server-only env var "${prop}" on the client.`);
        }
        return Reflect.get(target, prop);
    },
}) as ServerEnv & ClientEnv;