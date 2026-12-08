/**
 * errors.ts
 *
 * Small error toolkit for API routes.
 *  - AppError: an Error with an HTTP status, a machine-readable code and a
 *    `userFacing` flag (is the message safe to show to end users?).
 *  - Factory helpers (badRequest, notFound, ...) for common statuses.
 *  - errorResponse(): turn anything thrown into a JSON Response.
 *  - parseErrorFromResponse(): turn a failed fetch Response back into an AppError.
 *
 * Uses only Web-standard APIs (Response, JSON), so it works in Next.js route
 * handlers, Remix, Hono, Cloudflare Workers, Deno, Bun and Node 18+.
 */

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type ErrorCode =
    | "BAD_REQUEST"
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "NOT_FOUND"
    | "METHOD_NOT_ALLOWED"
    | "CONFLICT"
    | "UNPROCESSABLE"
    | "RATE_LIMITED"
    | "INTERNAL"
    | "NOT_IMPLEMENTED"
    | "BAD_GATEWAY"
    | "UNAVAILABLE"
    | "UNKNOWN"
    | (string & {}); // allow custom codes while keeping autocomplete

export interface AppErrorOptions {
    /** HTTP status code. Defaults to 500. */
    status?: number;
    /** Machine-readable code. Defaults to one derived from the status. */
    code?: ErrorCode;
    /**
     * If true, `message` and `details` are safe to show users and are sent to the
     * client as-is. If false, the client only receives a generic message.
     * Defaults to true for 4xx, false for 5xx.
     */
    userFacing?: boolean;
    /** Extra structured info (e.g. validation errors). Only sent if userFacing. */
    details?: unknown;
    /** The underlying error, kept for logging. Never sent to the client. */
    cause?: unknown;
    /** Extra response headers (e.g. Retry-After). */
    headers?: Record<string, string>;
}

/** The JSON shape sent over the wire. */
export interface ErrorPayload {
    error: {
        code: ErrorCode;
        message: string;
        status: number;
        userFacing: boolean;
        details?: unknown;
    };
}

/* ------------------------------------------------------------------ */
/* Defaults                                                            */
/* ------------------------------------------------------------------ */

const CODE_BY_STATUS: Record<number, ErrorCode> = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    422: "UNPROCESSABLE",
    429: "RATE_LIMITED",
    500: "INTERNAL",
    501: "NOT_IMPLEMENTED",
    502: "BAD_GATEWAY",
    503: "UNAVAILABLE",
};

const GENERIC_MESSAGE_BY_STATUS: Record<number, string> = {
    400: "The request was invalid.",
    401: "You need to sign in to do that.",
    403: "You don't have permission to do that.",
    404: "We couldn't find what you were looking for.",
    405: "That method isn't allowed.",
    409: "That conflicts with the current state.",
    422: "We couldn't process that request.",
    429: "Too many requests. Please try again shortly.",
    500: "Something went wrong on our end.",
    501: "That isn't supported yet.",
    502: "Upstream service error.",
    503: "The service is temporarily unavailable.",
};

const genericMessage = (status: number): string =>
    GENERIC_MESSAGE_BY_STATUS[status] ??
    (status >= 500 ? "Something went wrong on our end." : "The request failed.");

/* ------------------------------------------------------------------ */
/* AppError                                                            */
/* ------------------------------------------------------------------ */

export class AppError extends Error {
    readonly status: number;
    readonly code: ErrorCode;
    readonly userFacing: boolean;
    readonly details?: unknown;
    readonly headers?: Record<string, string>;

    constructor(message: string, options: AppErrorOptions = {}) {
        super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
        this.name = "AppError";

        const status = options.status ?? 500;
        this.status = status;
        this.code = options.code ?? CODE_BY_STATUS[status] ?? (status >= 500 ? "INTERNAL" : "UNKNOWN");
        this.userFacing = options.userFacing ?? status < 500;
        this.details = options.details;
        this.headers = options.headers;

        // Keep instanceof working if compiled to ES5.
        Object.setPrototypeOf(this, new.target.prototype);
    }

    /** What the client should see. Hides message/details unless userFacing. */
    toPayload(): ErrorPayload {
        return {
            error: {
                code: this.code,
                message: this.userFacing ? this.message : genericMessage(this.status),
                status: this.status,
                userFacing: this.userFacing,
                ...(this.userFacing && this.details !== undefined ? { details: this.details } : {}),
            },
        };
    }

    /** Build a JSON Response ready to return from an API route. */
    toResponse(): Response {
        return Response.json(this.toPayload(), {
            status: this.status,
            headers: this.headers,
        });
    }
}

export const isAppError = (err: unknown): err is AppError => err instanceof AppError;

/* ------------------------------------------------------------------ */
/* Factory helpers                                                     */
/* ------------------------------------------------------------------ */

type Opts = Omit<AppErrorOptions, "status">;

const make =
    (status: number, defaultMessage: string) =>
        (message: string = defaultMessage, options: Opts = {}) =>
            new AppError(message, { ...options, status });

export const badRequest = make(400, "Bad request");
export const unauthorized = make(401, "Unauthorized");
export const forbidden = make(403, "Forbidden");
export const notFound = make(404, "Not found");
export const methodNotAllowed = make(405, "Method not allowed");
export const conflict = make(409, "Conflict");
export const unprocessable = make(422, "Unprocessable entity");
export const internal = make(500, "Internal server error");
export const notImplemented = make(501, "Not implemented");
export const badGateway = make(502, "Bad gateway");
export const unavailable = make(503, "Service unavailable");

export const rateLimited = (
    message = "Too many requests",
    options: Opts & { retryAfterSeconds?: number } = {},
) => {
    const { retryAfterSeconds, ...rest } = options;
    return new AppError(message, {
        ...rest,
        status: 429,
        headers: {
            ...rest.headers,
            ...(retryAfterSeconds !== undefined ? { "Retry-After": String(retryAfterSeconds) } : {}),
        },
    });
};

/* ------------------------------------------------------------------ */
/* Server side: normalise + respond                                    */
/* ------------------------------------------------------------------ */

/**
 * Turn anything that was thrown into an AppError.
 * Unknown errors become non-user-facing 500s with the original kept as `cause`.
 */
export function toAppError(err: unknown): AppError {
    if (isAppError(err)) return err;
    const message = err instanceof Error ? err.message : typeof err === "string" ? err : "Unknown error";
    return new AppError(message, { status: 500, userFacing: false, cause: err });
}

type ErrorLogger = (err: AppError) => void;

const defaultErrorLogger: ErrorLogger = (e) => {
    if (!e.userFacing || e.status >= 500) console.error(e, e.cause);
};

let errorLogger: ErrorLogger = defaultErrorLogger;

/**
 * Where errorResponse() reports errors. Defaults to console.error; point it at
 * your logger with installErrorLogging() (logger-request.ts). Pass null to reset.
 */
export function setErrorLogger(fn: ErrorLogger | null): void {
    errorLogger = fn ?? defaultErrorLogger;
}

/**
 * Convert anything thrown into a JSON error Response.
 * Non-user-facing errors are logged server-side (override with `log`).
 *
 * @example
 * export async function GET(req: Request) {
 *   try {
 *     const post = await getPost(id);
 *     if (!post) throw notFound("Post not found");
 *     return Response.json(post);
 *   } catch (err) {
 *     return errorResponse(err);
 *   }
 * }
 */
export function errorResponse(
    err: unknown,
    log: (err: AppError) => void = (e) => errorLogger(e),
): Response {
    const appError = toAppError(err);
    log(appError);
    return appError.toResponse();
}

/**
 * Wrap a route handler so thrown errors are converted automatically.
 *
 * @example
 * export const GET = withErrorHandling(async (req) => {
 *   throw forbidden("Admins only");
 * });
 */
export function withErrorHandling<Args extends unknown[]>(
    handler: (...args: Args) => Promise<Response> | Response,
) {
    return async (...args: Args): Promise<Response> => {
        try {
            return await handler(...args);
        } catch (err) {
            return errorResponse(err);
        }
    };
}

/* ------------------------------------------------------------------ */
/* Client side: parse an error out of a failed request                 */
/* ------------------------------------------------------------------ */

function isErrorPayload(value: unknown): value is ErrorPayload {
    if (typeof value !== "object" || value === null) return false;
    const e = (value as { error?: unknown }).error;
    return typeof e === "object" && e !== null && typeof (e as { message?: unknown }).message === "string";
}

/**
 * Turn a non-ok fetch Response into an AppError.
 * Understands the payload produced by AppError.toPayload(); falls back
 * gracefully for HTML/plain-text/empty bodies (proxies, 502s, etc.).
 *
 * @example
 * const res = await fetch("/api/posts");
 * if (!res.ok) {
 *   const err = await parseErrorFromResponse(res);
 *   toast(err.userFacing ? err.message : "Something went wrong");
 *   return;
 * }
 */
export async function parseErrorFromResponse(res: Response): Promise<AppError> {
    const status = res.status;
    let body: unknown;

    try {
        const text = await res.clone().text();
        try {
            body = JSON.parse(text);
        } catch {
            body = text;
        }
    } catch {
        body = undefined;
    }

    if (isErrorPayload(body)) {
        const e = body.error;
        return new AppError(e.message, {
            status: typeof e.status === "number" ? e.status : status,
            code: e.code,
            userFacing: typeof e.userFacing === "boolean" ? e.userFacing : status < 500,
            details: e.details,
        });
    }

    // Not our format: never trust arbitrary bodies as user-facing text.
    return new AppError(res.statusText || genericMessage(status), {
        status,
        userFacing: false,
        details: typeof body === "string" && body.length < 500 ? body : undefined,
    });
}

/**
 * Convenience: normalise anything caught on the client.
 * Handles Responses, AppErrors, Errors (e.g. network failures) and unknowns.
 *
 * @example
 * try { ... } catch (err) { const e = await parseError(err); show(e); }
 */
export async function parseError(err: unknown): Promise<AppError> {
    if (isAppError(err)) return err;
    if (typeof Response !== "undefined" && err instanceof Response) {
        return parseErrorFromResponse(err);
    }
    if (err instanceof TypeError) {
        // fetch() rejects with TypeError on network failure
        return new AppError("Network error. Check your connection and try again.", {
            status: 0,
            code: "NETWORK_ERROR",
            userFacing: true,
            cause: err,
        });
    }
    return toAppError(err);
}