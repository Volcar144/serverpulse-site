/**
 * api.ts
 *
 * Type-safe data handling that pairs with errors.ts.
 *  - Success responses use { data: T }, errors use { error: {...} } (errors.ts).
 *  - route(): write handlers that just return data (or throw AppErrors). The
 *    return type is captured so the client can infer it with RouteData<>.
 *  - parseBody / parseQuery / parseWith: validate input with any schema that has
 *    .parse(), e.g. Zod, Valibot (via a wrapper), ArkType. Failures become 400s.
 *  - apiFetch(): typed client fetch that returns data or throws AppError.
 *  - Result helpers for "errors as values" style code.
 */

import {
    AppError,
    badRequest,
    errorResponse,
    parseError,
    parseErrorFromResponse,
    type ErrorPayload,
} from "./errors";

/* ------------------------------------------------------------------ */
/* Wire types                                                          */
/* ------------------------------------------------------------------ */

export interface ApiSuccess<T> {
    data: T;
}

/** Everything an API route can send back. */
export type ApiResponse<T> = ApiSuccess<T> | ErrorPayload;

/**
 * What a value looks like after JSON.stringify -> JSON.parse.
 * Date becomes string, toJSON() types are respected, etc. This is what the
 * client really receives, so server return types go through it.
 */
export type Jsonify<T> = T extends string | number | boolean | null | undefined | void
    ? T
    : T extends Date
        ? string
        : T extends { toJSON(): infer R }
            ? R
            : T extends readonly (infer U)[]
                ? Jsonify<U>[]
                : T extends object
                    ? { [K in keyof T]: Jsonify<T[K]> }
                    : never;

/* ------------------------------------------------------------------ */
/* Server: response helpers                                            */
/* ------------------------------------------------------------------ */

/** A Response that remembers (at the type level) what data it carries. */
export type TypedResponse<T> = Response & { readonly __data?: T };

export function ok<T>(data: T, init?: ResponseInit): TypedResponse<Jsonify<T>> {
    return Response.json({ data } satisfies ApiSuccess<T>, init) as TypedResponse<Jsonify<T>>;
}

export const created = <T>(data: T, init?: ResponseInit) => ok(data, { ...init, status: 201 });

export const noContent = (init?: ResponseInit) => new Response(null, { ...init, status: 204 });

/* ------------------------------------------------------------------ */
/* Server: typed route wrapper                                         */
/* ------------------------------------------------------------------ */

type DataOf<R> = R extends Response
    ? R extends { readonly __data?: infer D }
        ? D
        : unknown
    : Jsonify<R>;

/** A route handler that also carries its JSON data type and request body type. */
export type RouteHandler<Args extends unknown[], D, B = undefined> = ((
    ...args: Args
) => Promise<Response>) & {
    readonly __data: D;
    readonly __body: B;
};

/** Extract the data type a route returns, for use on the client. */
export type RouteData<H> = H extends { readonly __data: infer D } ? D : never;

/** Extract the (parsed) request body type a route expects. `undefined` if none. */
export type RouteBody<H> = H extends { readonly __body: infer B } ? B : never;

/** What a handler receives when `route()` is given validation options. */
export interface RouteInput<B, Q> {
    req: Request;
    /** Validated JSON body (typed from the schema). */
    body: B;
    /** Validated search params (typed from the schema). */
    query: Q;
}

export interface RouteOptions<B, Q> {
    /** Schema for the JSON body. Invalid or non-JSON bodies become a 400. */
    body?: Parser<B>;
    /** Schema for the URL search params. Invalid params become a 400. */
    query?: Parser<Q>;
}

/**
 * Wrap a handler so that:
 *  - returning a value sends it as { data } with status 200
 *  - returning undefined sends 204
 *  - returning a Response (ok(), created(), your own) passes through
 *  - throwing anything sends a proper error response (see errors.ts)
 *
 * @example
 * export const GET = route(async (req: Request) => {
 *   const user = await requireUser();
 *   return db.server.findMany({ where: { userId: user.id } });
 * });
 */
export function route<Args extends unknown[], R>(
    handler: (...args: Args) => R | Promise<R>,
): RouteHandler<Args, DataOf<Awaited<R>>>;

/**
 * Same, but with validated, typed input. The handler's first argument is
 * `{ req, body, query }`; any extra arguments (e.g. Next's `{ params }`) follow.
 * The body type is attached to the route so the client can be checked against it.
 *
 * @example
 * const CreateServer = z.object({ name: z.string().min(1) });
 *
 * export const POST = route(
 *   { body: CreateServer },
 *   async ({ body }) => {            // body: { name: string }
 *     const user = await requireUser();
 *     return created(await db.server.create({ data: { ...body, userId: user.id } }));
 *   },
 * );
 */
export function route<
    B = undefined,
    Q = undefined,
    Rest extends unknown[] = [],
    R = unknown,
>(
    options: RouteOptions<B, Q>,
    handler: (input: RouteInput<B, Q>, ...rest: Rest) => R | Promise<R>,
): RouteHandler<[Request, ...Rest], DataOf<Awaited<R>>, B>;

export function route(first: unknown, second?: unknown): unknown {
    const options = (typeof first === "function" ? undefined : first) as
        | RouteOptions<unknown, unknown>
        | undefined;
    const handler = (typeof first === "function" ? first : second) as (
        ...args: unknown[]
    ) => unknown;

    return async (req: Request, ...rest: unknown[]): Promise<Response> => {
        try {
            const result = options
                ? await handler(
                    {
                        req,
                        body: options.body ? await parseBody(req, options.body) : undefined,
                        query: options.query ? parseQuery(req, options.query) : undefined,
                    },
                    ...rest,
                )
                : await handler(req, ...rest);

            if (result instanceof Response) return result;
            if (result === undefined) return noContent();
            return ok(result);
        } catch (err) {
            return errorResponse(err);
        }
    };
}

/* ------------------------------------------------------------------ */
/* Server: input validation                                            */
/* ------------------------------------------------------------------ */

/** Anything with a throwing .parse(), which Zod schemas satisfy. */
export interface Parser<T> {
    parse(input: unknown): T;
}

/** Validate unknown input; failures become a user-facing 400 with details. */
export function parseWith<T>(schema: Parser<T>, input: unknown, message = "Invalid input"): T {
    try {
        return schema.parse(input);
    } catch (e) {
        // Zod (and similar) attach `issues`; other parsers may just throw an Error.
        const issues = (e as { issues?: unknown } | null)?.issues;
        throw badRequest(message, {
            details: issues ?? (e instanceof Error ? e.message : undefined),
            cause: e,
        });
    }
}

/** Read and validate a JSON request body. */
export async function parseBody<T>(req: Request, schema: Parser<T>): Promise<T> {
    let raw: unknown;
    try {
        raw = await req.json();
    } catch {
        throw badRequest("Request body must be valid JSON");
    }
    return parseWith(schema, raw, "Invalid request body");
}

/** Validate URL search params (all values arrive as strings, so use z.coerce). */
export function parseQuery<T>(req: Request, schema: Parser<T>): T {
    const params = Object.fromEntries(new URL(req.url).searchParams);
    return parseWith(schema, params, "Invalid query parameters");
}

/* ------------------------------------------------------------------ */
/* Client: typed fetch                                                 */
/* ------------------------------------------------------------------ */

export interface ApiInit extends Omit<RequestInit, "body"> {
    /** Sent as a JSON body with the right Content-Type. */
    json?: unknown;
    body?: BodyInit | null;
    /**
     * Max retries after a network error or a 429/502/503/504 response, with
     * exponential backoff. Default 2 for GET/HEAD and for any request that has an
     * idempotency key; other requests are never retried.
     */
    retries?: number;
    /** Base delay for backoff in ms (doubles each attempt, with jitter). Default 300. */
    retryDelayMs?: number;
    /**
     * Sent as the Idempotency-Key header, which makes retrying a POST/PUT/PATCH/DELETE safe.
     * `true` generates a random key (reused across retries); a string uses yours.
     * The server must support it, see idempotency.ts.
     */
    idempotencyKey?: boolean | string;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const backoffMs = (attempt: number, base: number) =>
    Math.min(base * 2 ** attempt, 8000) * (0.5 + Math.random() / 2);

function retryAfterMs(res: Response): number | undefined {
    const header = res.headers.get("Retry-After");
    if (!header) return undefined;
    const seconds = Number(header);
    const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
    return Number.isFinite(ms) && ms >= 0 ? Math.min(ms, 30_000) : undefined;
}

const isAbortError = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

const newIdempotencyKey = () =>
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/**
 * Fetch from your API and get back typed data, or an AppError is thrown.
 *
 * @example
 * type Servers = RouteData<typeof import("@/app/api/servers/route").GET>;
 * const servers = await apiFetch<Servers>("/api/servers");
 *
 * await apiFetch<void>("/api/servers", { method: "POST", json: { name: "x" } });
 */
export async function apiFetch<T>(input: RequestInfo | URL, init: ApiInit = {}): Promise<T> {
    const { json, headers, retries, retryDelayMs = 300, idempotencyKey, ...rest } = init;
    const method = (rest.method ?? "GET").toUpperCase();
    const finalHeaders = new Headers(headers);
    let body = rest.body;

    if (json !== undefined) {
        body = JSON.stringify(json);
        if (!finalHeaders.has("Content-Type")) finalHeaders.set("Content-Type", "application/json");
    }

    const key = idempotencyKey === true ? newIdempotencyKey() : idempotencyKey || undefined;
    if (key && !finalHeaders.has("Idempotency-Key")) finalHeaders.set("Idempotency-Key", key);

    // Only retry when repeating the request can't do harm.
    const retryable = method === "GET" || method === "HEAD" || Boolean(key);
    const maxRetries = retryable ? (retries ?? 2) : 0;

    for (let attempt = 0; ; attempt++) {
        let res: Response;
        try {
            res = await fetch(input, { ...rest, headers: finalHeaders, body });
        } catch (e) {
            if (isAbortError(e)) throw e; // cancelled on purpose, let callers detect it
            if (attempt >= maxRetries) throw await parseError(e); // network failure
            await sleep(backoffMs(attempt, retryDelayMs));
            continue;
        }

        if (!res.ok) {
            if (RETRYABLE_STATUS.has(res.status) && attempt < maxRetries) {
                await sleep(retryAfterMs(res) ?? backoffMs(attempt, retryDelayMs));
                continue;
            }
            throw await parseErrorFromResponse(res);
        }

        if (res.status === 204) return undefined as T;

        const payload = (await res.json()) as ApiSuccess<T>;
        return payload.data;
    }
}

/* ------------------------------------------------------------------ */
/* Result helpers (errors as values)                                   */
/* ------------------------------------------------------------------ */

export type Result<T, E = AppError> = { ok: true; data: T } | { ok: false; error: E };

/** Turn a promise into a Result so you can branch instead of try/catch. */
export async function safe<T>(promise: Promise<T>): Promise<Result<T>> {
    try {
        return { ok: true, data: await promise };
    } catch (e) {
        return { ok: false, error: await parseError(e) };
    }
}

/** apiFetch, but returns a Result instead of throwing. */
export const safeApiFetch = <T>(input: RequestInfo | URL, init?: ApiInit): Promise<Result<T>> =>
    safe(apiFetch<T>(input, init));

/* ------------------------------------------------------------------ */
/* Client: calls checked against a route's types                       */
/* ------------------------------------------------------------------ */

type AnyRoute = { readonly __data: unknown; readonly __body: unknown };

/**
 * Args for apiCall: if the route declares a body, `json` is required and must
 * match it (as it looks after JSON serialization, e.g. Date -> string).
 */
export type CallArgs<H extends AnyRoute> = [RouteBody<H>] extends [undefined]
    ? [init?: ApiInit]
    : [init: Omit<ApiInit, "json"> & { json: Jsonify<RouteBody<H>> }];

/**
 * Like apiFetch, but the route's type supplies both the request body and the
 * response data types, so neither can drift from the server.
 *
 * @example
 * import type { POST } from "@/app/api/servers/route";
 *
 * const server = await apiCall<typeof POST>("/api/servers", {
 *   method: "POST",
 *   json: { name: "Main" },   // checked against the server's schema
 * });                          // server: typed from the handler's return value
 */
export function apiCall<H extends AnyRoute>(
    input: RequestInfo | URL,
    ...args: CallArgs<H>
): Promise<RouteData<H>> {
    return apiFetch<RouteData<H>>(input, (args as unknown as [ApiInit?])[0]);
}

/** apiCall, but returns a Result instead of throwing. */
export function safeApiCall<H extends AnyRoute>(
    input: RequestInfo | URL,
    ...args: CallArgs<H>
): Promise<Result<RouteData<H>>> {
    return safe(apiCall<H>(input, ...args));
}
