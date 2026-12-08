/**
 * logger-otel.ts
 *
 * OpenTelemetry for logger.ts, with no OpenTelemetry dependency of its own:
 * you pass in the objects from your own @opentelemetry packages, so it
 * follows whatever version you've installed.
 *
 *   import { logs } from "@opentelemetry/api-logs";
 *   import * as otel from "@opentelemetry/api";
 *
 *   const logger = createLogger({
 *     service: "console",
 *     traceContext: otelTraceContext(otel),                 // trace/span ids on every record
 *     transports: [consoleTransport(), otelTransport(logs.getLogger("console"))],
 *   });
 *
 * otelTransport only *emits* to the OpenTelemetry Logs API. Getting those
 * records out of the process (OTLP to Grafana, Honeycomb, Datadog, Axiom...)
 * needs a LoggerProvider with an exporter registered at startup, which is your
 * OpenTelemetry SDK setup (e.g. instrumentation.ts in Next.js, with `@vercel/otel`
 * or NodeSDK). Without one the Logs API is a silent no-op.
 *
 * Because records are emitted inside the active context, the SDK attaches the
 * current trace and span ids itself.
 */

import type { LogLevel, LogRecord, TraceContext, Transport } from "./logger";

/** OpenTelemetry SeverityNumber values (the spec's fixed numbers). */
export const OTEL_SEVERITY: Record<LogLevel, number> = {
    trace: 1,
    debug: 5,
    info: 9,
    warn: 13,
    error: 17,
    fatal: 21,
};

type AttributeValue = string | number | boolean | Array<string | number | boolean>;

/** The part of @opentelemetry/api-logs's Logger that we use. */
export interface OtelLoggerLike {
    emit(record: {
        timestamp?: number;
        severityNumber?: number;
        severityText?: string;
        body?: string;
        attributes?: Record<string, AttributeValue | undefined>;
    }): void;
}

function toAttribute(value: unknown): AttributeValue | undefined {
    if (value === null || value === undefined) return undefined;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
    if (Array.isArray(value) && value.every((v) => ["string", "number", "boolean"].includes(typeof v))) {
        return value as Array<string | number | boolean>;
    }
    return JSON.stringify(value); // nested data becomes a JSON string
}

/** Records -> attributes, using OpenTelemetry's `exception.*` names for errors. */
export function recordToOtelAttributes(r: LogRecord): Record<string, AttributeValue | undefined> {
    const attributes: Record<string, AttributeValue | undefined> = {};
    for (const [k, v] of Object.entries(r.attributes)) attributes[k] = toAttribute(v);
    if (r.error) {
        attributes["exception.type"] = r.error.type;
        attributes["exception.message"] = r.error.message;
        attributes["exception.stacktrace"] = r.error.stack;
        if (r.error.code) attributes["error.code"] = r.error.code;
        if (r.error.status !== undefined) attributes["error.status"] = r.error.status;
    }
    return attributes;
}

export function otelTransport(otelLogger: OtelLoggerLike, options: { minLevel?: LogLevel } = {}): Transport {
    return {
        name: "otel",
        minLevel: options.minLevel,
        log(r) {
            otelLogger.emit({
                timestamp: r.time,
                severityNumber: OTEL_SEVERITY[r.level],
                severityText: r.level.toUpperCase(),
                body: r.message,
                attributes: recordToOtelAttributes(r),
            });
        },
    };
}

/** The part of @opentelemetry/api we use. Pass `import * as otel from "@opentelemetry/api"`. */
export interface OtelApiLike {
    trace: {
        getActiveSpan(): { spanContext(): { traceId: string; spanId: string } } | undefined;
    };
}

/** For createLogger({ traceContext }): puts the active trace/span ids on every record, so other transports (console, HTTP) correlate too. */
export function otelTraceContext(api: OtelApiLike): () => TraceContext | undefined {
    return () => {
        const ctx = api.trace.getActiveSpan()?.spanContext();
        if (!ctx || /^0+$/.test(ctx.traceId)) return undefined; // invalid / no active trace
        return { traceId: ctx.traceId, spanId: ctx.spanId };
    };
}