/**
 * logger.ts
 *
 * Structured logging with pluggable destinations ("transports"). No
 * dependencies, no Node-only APIs, so it runs in Next.js (node and edge),
 * workers, Bun and Deno.
 *
 *   const logger = createLogger({
 *     service: "console",
 *     transports: [
 *       consoleTransport(),                                   // always
 *       otelTransport(logs.getLogger("console")),             // OpenTelemetry (logger-otel.ts)
 *       axiomTransport({ token, dataset: "app" }),            // or any HTTP provider
 *       callbackTransport((r) => Sentry.captureException(r.error), { minLevel: "error" }),
 *     ],
 *   });
 *
 *   logger.info("server created", { serverId, plan });
 *   logger.error("ingest failed", err, { serverId });   // Error + attributes, any order
 *   const log = logger.child({ serverId });             // adds fields to every line
 *
 * Secrets are redacted automatically (password, token, authorization, cookie...).
 * A transport that throws can never break your request.
 *
 * SERVERLESS: buffered transports (http) send in the background. Await
 * `logger.flush()` before the function ends, e.g. with Next's `after()`;
 * logger-request.ts's `logged()` does this for you.
 */

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export const LOG_LEVELS = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60 } as const;
export type LogLevel = keyof typeof LOG_LEVELS;

export interface SerializedError {
    type: string;
    message: string;
    stack?: string;
    /** From AppError, when present. */
    code?: string;
    status?: number;
    details?: unknown;
    cause?: SerializedError;
}

/** What a transport receives. Already sanitized and redacted. */
export interface LogRecord {
    /** Epoch milliseconds. */
    time: number;
    level: LogLevel;
    message: string;
    service?: string;
    attributes: Record<string, unknown>;
    error?: SerializedError;
    traceId?: string;
    spanId?: string;
}

export interface Transport {
    name?: string;
    /** Skip records below this level for this transport only. */
    minLevel?: LogLevel;
    log(record: LogRecord): void | Promise<void>;
    /** Send anything buffered. */
    flush?(): Promise<void>;
}

export interface TraceContext {
    traceId?: string;
    spanId?: string;
}

export interface LoggerOptions {
    /** Defaults to LOG_LEVEL, else "debug" in development and "info" otherwise. "silent" turns logging off. */
    level?: LogLevel | "silent";
    service?: string;
    /** Defaults to consoleTransport(). */
    transports?: Transport[];
    /** Fields on every record. */
    bindings?: Record<string, unknown>;
    /** Extra keys to redact (matched as case-insensitive substrings of the field name). */
    redact?: string[];
    /** Fields computed at log time, e.g. the current request id (see logger-request.ts). */
    context?: () => Record<string, unknown> | undefined;
    /** Attach trace/span ids to records (see otelTraceContext in logger-otel.ts). */
    traceContext?: () => TraceContext | undefined;
}

export interface Logger {
    trace(message: string, ...rest: LogExtra[]): void;
    debug(message: string, ...rest: LogExtra[]): void;
    info(message: string, ...rest: LogExtra[]): void;
    warn(message: string, ...rest: LogExtra[]): void;
    error(message: string | Error, ...rest: LogExtra[]): void;
    fatal(message: string | Error, ...rest: LogExtra[]): void;
    log(level: LogLevel, message: string | Error, ...rest: LogExtra[]): void;
    /** A logger that adds these fields to everything it logs. */
    child(bindings: Record<string, unknown>): Logger;
    isLevelEnabled(level: LogLevel): boolean;
    /** Send anything buffered by transports. Safe to call any time. */
    flush(): Promise<void>;
}

/** Extra arguments: an Error becomes `error`; an object is merged into the attributes. */
export type LogExtra = Error | Record<string, unknown> | null | undefined;

/* ------------------------------------------------------------------ */
/* Sanitizing: errors, redaction, safe depth                           */
/* ------------------------------------------------------------------ */

const DEFAULT_REDACT = [
    "password",
    "passwd",
    "secret",
    "token",
    "authorization",
    "cookie",
    "apikey",
    "api_key",
    "private",
    "credential",
];

const MAX_DEPTH = 6;
const MAX_ARRAY = 100;
const MAX_STRING = 8_000;

function makeSanitizer(extraRedact: string[] = []) {
    const redactKeys = [...DEFAULT_REDACT, ...extraRedact].map((k) => k.toLowerCase());
    const isSecret = (key: string) => {
        const k = key.toLowerCase();
        return redactKeys.some((r) => k.includes(r));
    };

    function sanitize(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
        if (value === null || value === undefined) return value;
        switch (typeof value) {
            case "string":
                return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…[truncated]` : value;
            case "number":
                return Number.isFinite(value) ? value : String(value);
            case "boolean":
                return value;
            case "bigint":
                return value.toString();
            case "symbol":
                return value.toString();
            case "function":
                return undefined;
        }

        const obj = value as object;
        if (value instanceof Date) return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
        if (value instanceof Error) return serialize(value, depth, seen);
        if (seen.has(obj)) return "[circular]";
        if (depth >= MAX_DEPTH) return "[max depth]";
        seen.add(obj);

        let out: unknown;
        if (Array.isArray(value)) {
            out = value.slice(0, MAX_ARRAY).map((v) => sanitize(v, depth + 1, seen));
        } else if (value instanceof Map) {
            out = sanitize(Object.fromEntries(value), depth, seen);
        } else if (value instanceof Set) {
            out = sanitize([...value], depth, seen);
        } else {
            const result: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(obj)) {
                result[k] = isSecret(k) ? "[redacted]" : sanitize(v, depth + 1, seen);
            }
            out = result;
        }
        seen.delete(obj);
        return out;
    }

    function serialize(err: unknown, depth = 0, seen = new WeakSet<object>()): SerializedError {
        if (!(err instanceof Error)) {
            const text = typeof err === "string" ? err : JSON.stringify(sanitize(err, depth, seen)) ?? String(err);
            return { type: "NonError", message: text };
        }
        const e = err as Error & { code?: unknown; status?: unknown; details?: unknown };
        const out: SerializedError = { type: e.name || "Error", message: e.message, stack: e.stack };
        if (typeof e.code === "string") out.code = e.code;
        if (typeof e.status === "number") out.status = e.status;
        if (e.details !== undefined) out.details = sanitize(e.details, depth + 1, seen);
        if (e.cause !== undefined && depth < 3) out.cause = serialize(e.cause, depth + 1, seen);
        return out;
    }

    return { sanitize, serialize };
}

/** Turn any thrown value into plain data. Exported for use outside the logger. */
export const serializeError = (err: unknown): SerializedError => makeSanitizer().serialize(err);

/* ------------------------------------------------------------------ */
/* Logger                                                              */
/* ------------------------------------------------------------------ */

function readEnv(name: string): string | undefined {
    try {
        return typeof process !== "undefined" ? process.env?.[name] : undefined;
    } catch {
        return undefined;
    }
}

function defaultLevel(): LogLevel | "silent" {
    const fromEnv = readEnv("LOG_LEVEL")?.toLowerCase();
    if (fromEnv === "silent" || (fromEnv && fromEnv in LOG_LEVELS)) return fromEnv as LogLevel | "silent";
    return readEnv("NODE_ENV") === "development" ? "debug" : "info";
}

const SILENT = 1000;

export function createLogger(options: LoggerOptions = {}): Logger {
    const threshold = (() => {
        const level = options.level ?? defaultLevel();
        return level === "silent" ? SILENT : LOG_LEVELS[level];
    })();
    const transports = options.transports ?? [consoleTransport()];
    const { sanitize, serialize } = makeSanitizer(options.redact);

    function emit(bindings: Record<string, unknown>, level: LogLevel, first: string | Error, rest: LogExtra[]) {
        if (LOG_LEVELS[level] < threshold) return;

        let message: string;
        let error: unknown;
        const extra: Record<string, unknown> = {};

        if (first instanceof Error) {
            error = first;
            message = first.message;
        } else {
            message = String(first);
        }
        for (const item of rest) {
            if (item instanceof Error) error ??= item;
            else if (item && typeof item === "object") Object.assign(extra, item);
        }

        let dynamic: Record<string, unknown> | undefined;
        let trace: TraceContext | undefined;
        try {
            dynamic = options.context?.();
            trace = options.traceContext?.();
        } catch {
            /* never let context lookups break logging */
        }

        const record: LogRecord = {
            time: Date.now(),
            level,
            message,
            service: options.service,
            attributes: sanitize({ ...options.bindings, ...dynamic, ...bindings, ...extra }) as Record<string, unknown>,
            error: error === undefined ? undefined : serialize(error),
            traceId: trace?.traceId,
            spanId: trace?.spanId,
        };

        for (const t of transports) {
            if (t.minLevel && LOG_LEVELS[level] < LOG_LEVELS[t.minLevel]) continue;
            try {
                const out = t.log(record);
                if (out && typeof (out as Promise<void>).catch === "function") (out as Promise<void>).catch(() => {});
            } catch {
                /* a broken transport must never break the app */
            }
        }
    }

    function make(bindings: Record<string, unknown>): Logger {
        const at = (level: LogLevel) => (message: string | Error, ...rest: LogExtra[]) =>
            emit(bindings, level, message, rest);
        return {
            trace: at("trace"),
            debug: at("debug"),
            info: at("info"),
            warn: at("warn"),
            error: at("error"),
            fatal: at("fatal"),
            log: (level, message, ...rest) => emit(bindings, level, message, rest),
            child: (more) => make({ ...bindings, ...more }),
            isLevelEnabled: (level) => LOG_LEVELS[level] >= threshold,
            async flush() {
                await Promise.allSettled(transports.map((t) => t.flush?.()));
            },
        };
    }

    return make({});
}

/* ------------------------------------------------------------------ */
/* Transports                                                          */
/* ------------------------------------------------------------------ */

export interface ConsoleTransportOptions {
    /** "json" is one line per record (what log platforms want). Default: pretty in development, json otherwise. */
    format?: "json" | "pretty";
    minLevel?: LogLevel;
}

/** The record as a flat JSON-friendly object. */
export function recordToJson(r: LogRecord): Record<string, unknown> {
    return {
        ...r.attributes,
        time: new Date(r.time).toISOString(),
        level: r.level,
        message: r.message,
        ...(r.service ? { service: r.service } : {}),
        ...(r.traceId ? { traceId: r.traceId } : {}),
        ...(r.spanId ? { spanId: r.spanId } : {}),
        ...(r.error ? { error: r.error } : {}),
    };
}

export function consoleTransport(options: ConsoleTransportOptions = {}): Transport {
    const format = options.format ?? (readEnv("NODE_ENV") === "development" ? "pretty" : "json");
    return {
        name: "console",
        minLevel: options.minLevel,
        log(r) {
            const sink: (...args: unknown[]) => void =
                r.level === "error" || r.level === "fatal"
                    ? console.error
                    : r.level === "warn"
                        ? console.warn
                        : r.level === "debug" || r.level === "trace"
                            ? console.debug
                            : console.log;

            if (format === "json") {
                sink(JSON.stringify(recordToJson(r)));
                return;
            }
            const time = new Date(r.time).toISOString().slice(11, 19);
            const attrs = Object.keys(r.attributes).length ? ` ${JSON.stringify(r.attributes)}` : "";
            const err = r.error ? `\n${r.error.stack ?? `${r.error.type}: ${r.error.message}`}` : "";
            sink(`${time} ${r.level.toUpperCase().padEnd(5)} ${r.message}${attrs}${err}`);
        },
    };
}

/**
 * Hand every record to your own function. This is the escape hatch for any
 * provider that has an SDK: Sentry, PostHog, LogRocket, a database, Slack...
 *
 *   callbackTransport(
 *     (r) => Sentry.captureException(r.error ?? new Error(r.message), { extra: r.attributes }),
 *     { minLevel: "error" },
 *   );
 */
export function callbackTransport(
    fn: (record: LogRecord) => void | Promise<void>,
    options: { minLevel?: LogLevel; flush?: () => Promise<void> } = {},
): Transport {
    return { name: "callback", minLevel: options.minLevel, log: fn, flush: options.flush };
}

export interface HttpTransportOptions {
    url: string;
    headers?: Record<string, string>;
    /** Shape each record for the provider. Default: recordToJson. */
    map?: (record: LogRecord) => unknown;
    /** Shape the whole batch into a request body. Default: a JSON array. */
    serialize?: (items: unknown[]) => string;
    minLevel?: LogLevel;
    /** Send as soon as this many are queued. Default 20. */
    batchSize?: number;
    /** Otherwise send this long after the first queued record. Default 2000. */
    flushIntervalMs?: number;
    /** Drop the oldest beyond this many queued records. Default 1000. */
    maxQueue?: number;
    timeoutMs?: number;
    /** Called when a send fails. Defaults to doing nothing (so logging can't loop). */
    onError?: (error: unknown, dropped: number) => void;
    fetch?: typeof fetch;
}

/**
 * Batched HTTP delivery to any log service that accepts JSON.
 * Buffered, so on serverless call `await logger.flush()` before the function ends.
 */
export function httpTransport(options: HttpTransportOptions): Transport {
    const {
        url,
        headers,
        map = recordToJson,
        serialize = (items: unknown[]) => JSON.stringify(items),
        batchSize = 20,
        flushIntervalMs = 2_000,
        maxQueue = 1_000,
        timeoutMs = 5_000,
        onError,
    } = options;
    const doFetch = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

    let queue: unknown[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pending = new Set<Promise<void>>();

    async function send(items: unknown[]) {
        const ctrl = new AbortController();
        const abortTimer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
            const res = await doFetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...headers },
                body: serialize(items),
                signal: ctrl.signal,
            });
            if (!res.ok) onError?.(new Error(`Log delivery failed: HTTP ${res.status}`), items.length);
        } catch (e) {
            onError?.(e, items.length);
        } finally {
            clearTimeout(abortTimer);
        }
    }

    function drain() {
        if (timer) {
            clearTimeout(timer);
            timer = undefined;
        }
        if (queue.length === 0) return;
        const items = queue;
        queue = [];
        const p = send(items).finally(() => pending.delete(p));
        pending.add(p);
    }

    return {
        name: "http",
        minLevel: options.minLevel,
        log(record) {
            queue.push(map(record));
            if (queue.length > maxQueue) queue.splice(0, queue.length - maxQueue);
            if (queue.length >= batchSize) return drain();
            if (!timer) {
                timer = setTimeout(drain, flushIntervalMs);
                (timer as { unref?: () => void }).unref?.(); // don't keep a Node process alive for logs
            }
        },
        async flush() {
            drain();
            await Promise.allSettled([...pending]);
        },
    };
}

/* ------------------------------------------------------------------ */
/* Provider presets (thin wrappers over httpTransport)                 */
/*                                                                     */
/* Endpoints and field names follow each provider's public HTTP ingest */
/* docs as I know them. Check them against your account (region/host)  */
/* before relying on them; override `url` if yours differs.            */
/* ------------------------------------------------------------------ */

type PresetOptions = Pick<
    HttpTransportOptions,
    "minLevel" | "batchSize" | "flushIntervalMs" | "maxQueue" | "timeoutMs" | "onError" | "fetch"
>;

/** Axiom: https://axiom.co/docs/send-data/ingest */
export function axiomTransport(
    options: PresetOptions & { token: string; dataset: string; url?: string },
): Transport {
    const base = options.url ?? "https://api.axiom.co";
    return httpTransport({
        ...options,
        url: `${base}/v1/datasets/${encodeURIComponent(options.dataset)}/ingest`,
        headers: { Authorization: `Bearer ${options.token}` },
        map: (r) => {
            const { time, ...rest } = recordToJson(r);
            return { _time: time, ...rest };
        },
    });
}

/**
 * Better Stack (Logtail). Use the "ingesting host" shown on your source's page
 * as `url`, e.g. "https://s123456.eu-nbg-2.betterstackdata.com".
 */
export function betterStackTransport(options: PresetOptions & { token: string; url: string }): Transport {
    return httpTransport({
        ...options,
        headers: { Authorization: `Bearer ${options.token}` },
        map: (r) => {
            const { time, ...rest } = recordToJson(r);
            return { dt: time, ...rest };
        },
    });
}

/** Datadog logs. `site` is your Datadog site, e.g. "datadoghq.com" or "datadoghq.eu". */
export function datadogTransport(
    options: PresetOptions & { apiKey: string; site?: string; service?: string; source?: string; tags?: string },
): Transport {
    return httpTransport({
        ...options,
        url: `https://http-intake.logs.${options.site ?? "datadoghq.com"}/api/v2/logs`,
        headers: { "DD-API-KEY": options.apiKey },
        map: (r) => ({
            ...recordToJson(r),
            status: r.level,
            ddsource: options.source ?? "nodejs",
            ...(options.service || r.service ? { service: options.service ?? r.service } : {}),
            ...(options.tags ? { ddtags: options.tags } : {}),
        }),
    });
}