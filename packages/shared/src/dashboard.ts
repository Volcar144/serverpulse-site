/**
 * dashboard.ts
 *
 * Pure helpers for dashboards: formatting, status colours, trends, time ranges
 * and chart data. No dependencies; works on the server and in the browser.
 *
 *   formatBytes(5_368_709_120)          // "5.0 GiB"
 *   formatDuration(274_000)             // "3d 4h"
 *   getStatus(cpu, THRESHOLDS.cpu)      // "ok" | "warn" | "critical"
 *   resolveRange("24h")                 // { from, to, intervalMs }
 *   bucketSeries(points, resolveRange("24h"))
 *   sparklinePath(values, { width: 120, height: 32 })
 */

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

const DASH = "â€“";

export interface NumberFormatOptions {
    /** 12400 -> "12.4K". */
    compact?: boolean;
    maximumFractionDigits?: number;
    /** Defaults to the runtime's locale. */
    locale?: string;
}

export function formatNumber(value: number | null | undefined, opts: NumberFormatOptions = {}): string {
    if (value == null || !Number.isFinite(value)) return DASH;
    return new Intl.NumberFormat(opts.locale, {
        notation: opts.compact ? "compact" : "standard",
        maximumFractionDigits: opts.maximumFractionDigits ?? (opts.compact ? 1 : 2),
    }).format(value);
}

const BINARY_UNITS = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];
const SI_UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

/** Bytes as KiB/MiB/GiB (1024-based). Pass `{ si: true }` for KB/MB/GB (1000-based). */
export function formatBytes(
    bytes: number | null | undefined,
    opts: { si?: boolean; decimals?: number } = {},
): string {
    if (bytes == null || !Number.isFinite(bytes)) return DASH;
    const base = opts.si ? 1000 : 1024;
    const units = opts.si ? SI_UNITS : BINARY_UNITS;
    const sign = bytes < 0 ? "-" : "";
    let value = Math.abs(bytes);
    let i = 0;
    while (value >= base && i < units.length - 1) {
        value /= base;
        i++;
    }
    // Whole bytes never need a decimal point.
    return `${sign}${value.toFixed(i === 0 ? 0 : (opts.decimals ?? 1))} ${units[i]}`;
}

/** 42.456 -> "42.5%". Pass `{ fraction: true }` if the input is 0..1. */
export function formatPercent(
    value: number | null | undefined,
    opts: { fraction?: boolean; decimals?: number } = {},
): string {
    if (value == null || !Number.isFinite(value)) return DASH;
    const pct = opts.fraction ? value * 100 : value;
    return `${pct.toFixed(opts.decimals ?? 1)}%`;
}

/** Milliseconds as "3d 4h", "5m 12s", "850ms". Shows at most `parts` units. */
export function formatDuration(ms: number | null | undefined, opts: { parts?: number } = {}): string {
    if (ms == null || !Number.isFinite(ms) || ms < 0) return DASH;
    if (ms < 1000) return `${Math.round(ms)}ms`;

    let seconds = Math.floor(ms / 1000);
    const units: [string, number][] = [
        ["d", 86_400],
        ["h", 3_600],
        ["m", 60],
        ["s", 1],
    ];
    const parts: string[] = [];
    for (const [label, size] of units) {
        const n = Math.floor(seconds / size);
        if (n > 0) {
            parts.push(`${n}${label}`);
            seconds -= n * size;
        }
    }
    return parts.slice(0, opts.parts ?? 2).join(" ");
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000_000],
    ["month", 2_592_000_000],
    ["week", 604_800_000],
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
    ["second", 1000],
];

/** "5 minutes ago", "in 2 hours", "now". */
export function formatRelativeTime(
    date: Date | number | string | null | undefined,
    opts: { now?: number; locale?: string } = {},
): string {
    if (date == null) return DASH;
    const time = new Date(date).getTime();
    if (Number.isNaN(time)) return DASH;

    const diff = time - (opts.now ?? Date.now());
    const rtf = new Intl.RelativeTimeFormat(opts.locale, { numeric: "auto" });
    for (const [unit, size] of RELATIVE_UNITS) {
        if (Math.abs(diff) >= size) return rtf.format(Math.round(diff / size), unit);
    }
    return rtf.format(0, "second"); // "now"
}

/* ------------------------------------------------------------------ */
/* Math                                                                */
/* ------------------------------------------------------------------ */

/** used/total as 0..100. Returns 0 when total is 0, so you never get NaN. */
export function percentOf(used: number, total: number): number {
    return total > 0 ? (used / total) * 100 : 0;
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface Trend {
    /** current - previous */
    change: number;
    /** Relative change in percent; null when previous is 0 (undefined). */
    percent: number | null;
    direction: "up" | "down" | "flat";
}

export function trend(current: number, previous: number): Trend {
    const change = current - previous;
    return {
        change,
        percent: previous === 0 ? null : (change / Math.abs(previous)) * 100,
        direction: change > 0 ? "up" : change < 0 ? "down" : "flat",
    };
}

export function summarize(values: readonly (number | null | undefined)[]) {
    const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (nums.length === 0) return { min: null, max: null, avg: null, last: null, count: 0 };
    return {
        min: Math.min(...nums),
        max: Math.max(...nums),
        avg: nums.reduce((a, b) => a + b, 0) / nums.length,
        last: nums[nums.length - 1],
        count: nums.length,
    };
}

/* ------------------------------------------------------------------ */
/* Status                                                              */
/* ------------------------------------------------------------------ */

export type Status = "ok" | "warn" | "critical" | "unknown";

export interface Thresholds {
    warn: number;
    critical: number;
    /**
     * "high" (default): bigger is worse, e.g. CPU. Triggers at value >= threshold.
     * "low": smaller is worse, e.g. free disk. Triggers at value <= threshold.
     */
    worse?: "high" | "low";
}

export function getStatus(value: number | null | undefined, t: Thresholds): Status {
    if (value == null || !Number.isFinite(value)) return "unknown";
    if (t.worse === "low") {
        return value <= t.critical ? "critical" : value <= t.warn ? "warn" : "ok";
    }
    return value >= t.critical ? "critical" : value >= t.warn ? "warn" : "ok";
}

/** Sensible starting points (percent used). Tune to taste. */
export const THRESHOLDS = {
    cpu: { warn: 70, critical: 90 },
    memory: { warn: 80, critical: 95 },
    disk: { warn: 80, critical: 90 },
} as const satisfies Record<string, Thresholds>;

/** Tailwind classes per status (full strings, so Tailwind can see them). */
export const STATUS_STYLES: Record<Status, { text: string; badge: string; dot: string }> = {
    ok: {
        text: "text-green-600",
        badge: "border-green-500/30 bg-green-500/10 text-green-600",
        dot: "bg-green-500",
    },
    warn: {
        text: "text-amber-600",
        badge: "border-amber-500/30 bg-amber-500/10 text-amber-600",
        dot: "bg-amber-500",
    },
    critical: {
        text: "text-destructive",
        badge: "border-destructive/30 bg-destructive/10 text-destructive",
        dot: "bg-destructive",
    },
    unknown: {
        text: "text-muted-foreground",
        badge: "border-border bg-muted text-muted-foreground",
        dot: "bg-muted-foreground",
    },
};

/* ------------------------------------------------------------------ */
/* Time ranges and series                                              */
/* ------------------------------------------------------------------ */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Range presets with a bucket size that gives a readable number of points. */
export const TIME_RANGES = {
    "1h": { label: "Last hour", ms: HOUR, bucketMs: MINUTE }, // 60 points
    "24h": { label: "Last 24 hours", ms: DAY, bucketMs: 15 * MINUTE }, // 96
    "7d": { label: "Last 7 days", ms: 7 * DAY, bucketMs: HOUR }, // 168
    "30d": { label: "Last 30 days", ms: 30 * DAY, bucketMs: 6 * HOUR }, // 120
} as const;

export type TimeRangeKey = keyof typeof TIME_RANGES;

export const isTimeRangeKey = (value: unknown): value is TimeRangeKey =>
    typeof value === "string" && value in TIME_RANGES;

export interface ResolvedRange {
    /** Epoch ms, inclusive. */
    from: number;
    /** Epoch ms, exclusive. */
    to: number;
    intervalMs: number;
}

export function resolveRange(key: TimeRangeKey, now: number = Date.now()): ResolvedRange {
    const r = TIME_RANGES[key];
    // Align the end to a bucket boundary so repeated calls produce stable buckets.
    const to = Math.ceil(now / r.bucketMs) * r.bucketMs;
    return { from: to - r.ms, to, intervalMs: r.bucketMs };
}

export interface Point {
    /** Epoch ms. */
    time: number;
    value: number;
}

export interface Bucket {
    /** Start of the bucket, epoch ms. */
    time: number;
    value: number | null;
}

export type Aggregate = "avg" | "sum" | "min" | "max" | "last" | "count";

export interface BucketOptions extends ResolvedRange {
    aggregate?: Aggregate;
    /**
     * What to put in empty buckets. "null" leaves a gap in charts, "zero" fills 0,
     * "previous" carries the last value forward. Defaults to "zero" for sum/count
     * and "null" for everything else.
     */
    fill?: "null" | "zero" | "previous";
}

const MAX_BUCKETS = 10_000;

/**
 * Group raw points into evenly spaced buckets so a chart gets one value per
 * interval, with no missing timestamps. Points outside [from, to) are ignored.
 */
export function bucketSeries(points: readonly Point[], opts: BucketOptions): Bucket[] {
    const { from, to, intervalMs, aggregate = "avg" } = opts;
    if (!(intervalMs > 0) || !(to > from)) throw new RangeError("Invalid bucket range");

    const count = Math.ceil((to - from) / intervalMs);
    if (count > MAX_BUCKETS) throw new RangeError(`Too many buckets (${count}); use a larger interval`);

    const fill = opts.fill ?? (aggregate === "sum" || aggregate === "count" ? "zero" : "null");
    const groups: number[][] = Array.from({ length: count }, () => []);

    for (const p of points) {
        if (!Number.isFinite(p.time) || !Number.isFinite(p.value)) continue;
        if (p.time < from || p.time >= to) continue;
        groups[Math.floor((p.time - from) / intervalMs)].push(p.value);
    }

    const reduce = (values: number[]): number => {
        switch (aggregate) {
            case "sum":
                return values.reduce((a, b) => a + b, 0);
            case "min":
                return Math.min(...values);
            case "max":
                return Math.max(...values);
            case "last":
                return values[values.length - 1];
            case "count":
                return values.length;
            default:
                return values.reduce((a, b) => a + b, 0) / values.length;
        }
    };

    let previous: number | null = null;
    return groups.map((values, i) => {
        let value: number | null;
        if (values.length > 0) {
            value = reduce(values);
            previous = value;
        } else {
            value = fill === "zero" ? 0 : fill === "previous" ? previous : null;
        }
        return { time: from + i * intervalMs, value };
    });
}

/**
 * An SVG path ("d" attribute) for a tiny line chart. null values break the line.
 *
 *   <svg width="120" height="32"><path d={sparklinePath(values, { width: 120, height: 32 })}
 *     fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
 */
export function sparklinePath(
    values: readonly (number | null | undefined)[],
    opts: { width: number; height: number; padding?: number },
): string {
    const { width, height, padding = 2 } = opts;
    const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (nums.length === 0) return "";

    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const span = max - min;
    const innerW = width - padding * 2;
    const innerH = height - padding * 2;
    const stepX = values.length > 1 ? innerW / (values.length - 1) : 0;

    let path = "";
    let drawing = false;
    values.forEach((v, i) => {
        if (typeof v !== "number" || !Number.isFinite(v)) {
            drawing = false;
            return;
        }
        const x = values.length > 1 ? padding + i * stepX : width / 2;
        // A flat series sits in the middle instead of dividing by zero.
        const y = span === 0 ? height / 2 : padding + innerH - ((v - min) / span) * innerH;
        path += `${drawing ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
        drawing = true;
    });
    return path;
}
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Dates                                                              */
/* ------------------------------------------------------------------ */

export function formatDate(value: Date | string | number, opts: Intl.DateTimeFormatOptions = {}, locale?: string): string {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat(locale, opts).format(d);
}