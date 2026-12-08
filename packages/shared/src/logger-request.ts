/**
 * logger-request.ts (server only; uses AsyncLocalStorage)
 *
 * Request-aware logging for route handlers:
 *   - every log line inside a request carries its requestId automatically
 *   - one access line per request: method, path, status, duration
 *   - an x-request-id header on the response (honours an incoming one)
 *   - thrown errors (errorResponse) go through your logger
 *
 * Setup, once (lib/log.ts):
 *
 *   import { after } from "next/server";
 *   export const logger = createServerLogger({ service: "console", transports: [...] });
 *   installErrorLogging(logger);
 *   export const withLogging = <H extends AnyHandler>(h: H) => logged(h, { logger, defer: after });
 *
 * Use (it keeps the handler's type, so the typed client still works):
 *
 *   export const GET = withLogging(route(async ({ req }) => { ... }));
 *
 * Anywhere deeper in that request:
 *
 *   import { logger } from "@/lib/log";
 *   logger.info("rolled up", { rows });      // includes requestId, no plumbing
 */

import { AsyncLocalStorage } from "node:async_hooks";

import { setErrorLogger } from "./errors";
import { createLogger, type Logger, type LoggerOptions } from "./logger";

const storage = new AsyncLocalStorage<Record<string, unknown>>();

/** Fields for the request currently being handled (empty outside one). */
export const getLogContext = (): Record<string, unknown> | undefined => storage.getStore();

/** Run `fn` so that logs inside it include `fields`. Nested calls add to the outer fields. */
export function runWithLogContext<T>(fields: Record<string, unknown>, fn: () => T): T {
    return storage.run({ ...storage.getStore(), ...fields }, fn);
}

/** createLogger that includes the current request's fields on every record. */
export function createServerLogger(options: LoggerOptions = {}): Logger {
    const outer = options.context;
    return createLogger({
        ...options,
        context: () => ({ ...outer?.(), ...getLogContext() }),
    });
}

const SAFE_ID = /^[A-Za-z0-9._-]{1,128}$/;

/** The incoming x-request-id if it looks sane, else a fresh one. */
export function requestIdFor(req: Request): string {
    const incoming = req.headers.get("x-request-id");
    if (incoming && SAFE_ID.test(incoming)) return incoming;
    return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyHandler = (req: Request, ...rest: any[]) => Promise<Response> | Response;

export interface LoggedOptions {
    logger: Logger;
    /**
     * Run after the response is sent so buffered transports get delivered on serverless:
     *   Next.js:  defer: after
     *   Vercel:   defer: (task) => waitUntil(task())
     */
    defer?: (task: () => Promise<void>) => void;
    /** Don't log these paths (health checks, etc.). */
    ignorePaths?: string[];
}

/** Wrap a route handler with request logging. Returns the same type, so route() typing survives. */
export function logged<H extends AnyHandler>(handler: H, options: LoggedOptions): H {
    const { logger, defer, ignorePaths = [] } = options;

    const wrapped = async (req: Request, ...rest: unknown[]): Promise<Response> => {
        const requestId = requestIdFor(req);
        const path = new URL(req.url).pathname; // no query string: it can carry tokens
        const skip = ignorePaths.includes(path);

        return runWithLogContext({ requestId }, async () => {
            const started = performance.now();
            try {
                const res = await handler(req, ...rest);
                const durationMs = Math.round(performance.now() - started);
                if (!skip) {
                    logger.log(res.status >= 500 ? "error" : res.status >= 400 ? "warn" : "info", "request", {
                        method: req.method,
                        path,
                        status: res.status,
                        durationMs,
                    });
                }
                try {
                    res.headers.set("x-request-id", requestId);
                } catch {
                    /* immutable response (e.g. a redirect): skip the header */
                }
                return res;
            } catch (err) {
                // route() converts errors to responses, so this is for handlers that throw outright.
                logger.error("request crashed", err instanceof Error ? err : new Error(String(err)), {
                    method: req.method,
                    path,
                    durationMs: Math.round(performance.now() - started),
                });
                throw err;
            } finally {
                if (defer) defer(() => logger.flush());
            }
        });
    };

    return wrapped as unknown as H;
}

/**
 * Send errorResponse()'s error logging through `logger` instead of console.error.
 * 5xx and unexpected errors are logged at "error"; expected 4xx are skipped.
 */
export function installErrorLogging(logger: Logger): void {
    setErrorLogger((err) => {
        if (!err.userFacing || err.status >= 500) {
            logger.error(err.message, err, { status: err.status, code: err.code });
        }
    });
}