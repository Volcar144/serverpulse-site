"use client";

import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { ErrorState, DataView, Skeleton } from "@/components/data-view";
import { EmptyState } from "@/components/empty-state";
import {
    STATUS_STYLES,
    TIME_RANGES,
    formatNumber,
    formatPercent,
    sparklinePath,
    type Status,
    type TimeRangeKey,
    type Trend,
} from "@serverpulse/shared";

/**
 * dashboard-layout.tsx
 *
 * Building blocks for dashboard pages:
 *
 *   <DashboardPage title="Overview" actions={<TimeRangePicker ... />}>
 *     <DashboardGrid>
 *       <StatCard label="CPU" value="42%" status="ok" sparkline={values} />
 *       <Widget title="Requests" size="half" data={...} loading={...}>
 *         {(data) => <YourChart data={data} />}
 *       </Widget>
 *     </DashboardGrid>
 *   </DashboardPage>
 *
 * Plain Tailwind with your theme tokens (bg-card, border-border, ...), so it
 * doesn't depend on shadcn's Card.
 */

const cx = (...parts: (string | false | null | undefined)[]) =>
    parts.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

/**
 * How wide a widget is. The grid has 6 columns on tablets and 12 on large
 * screens; these are written out in full so Tailwind can see every class.
 *
 *   quarter   2 per row on tablet, 4 per row on large screens
 *   third     2 per row on tablet, 3 per row on large screens
 *   half      2 per row on tablet and large screens
 *   twoThirds full row on tablet, two thirds on large screens
 *   full      always a full row
 *
 * On phones everything stacks in one column.
 */
export type WidgetSize = "quarter" | "third" | "half" | "twoThirds" | "full";

const SIZE_CLASS: Record<WidgetSize, string> = {
    quarter: "md:col-span-3 xl:col-span-3",
    third: "md:col-span-3 xl:col-span-4",
    half: "md:col-span-3 xl:col-span-6",
    twoThirds: "md:col-span-6 xl:col-span-8",
    full: "col-span-full",
};

export function DashboardPage({
                                  title,
                                  description,
                                  actions,
                                  children,
                                  className,
                              }: {
    title: string;
    description?: ReactNode;
    /** Buttons or pickers shown at the top right, e.g. a TimeRangePicker. */
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cx(
                "mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6",
                className,
            )}
        >
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
                    {description && (
                        <p className="mt-1 text-sm text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {actions && (
                    <div className="flex flex-wrap items-center gap-2">
                        {actions}
                    </div>
                )}
            </header>
            {children}
        </div>
    );
}

export function DashboardGrid({
                                  children,
                                  className,
                              }: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cx(
                "grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12",
                className,
            )}
        >
            {children}
        </div>
    );
}

/** A titled group of widgets: <Section title="Resources"><DashboardGrid>…</DashboardGrid></Section> */
export function Section({
                            title,
                            description,
                            actions,
                            children,
                        }: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="min-w-0">
                    <h2 className="text-base font-semibold tracking-tight">
                        {title}
                    </h2>
                    {description && (
                        <p className="text-sm text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {actions}
            </div>
            {children}
        </section>
    );
}

/* ------------------------------------------------------------------ */
/* Status and small charts                                             */
/* ------------------------------------------------------------------ */

const STATUS_LABEL: Record<Status, string> = {
    ok: "Healthy",
    warn: "Warning",
    critical: "Critical",
    unknown: "Unknown",
};

export function StatusBadge({
                                status,
                                children,
                                className,
                            }: {
    status: Status;
    /** Defaults to Healthy / Warning / Critical / Unknown. */
    children?: ReactNode;
    className?: string;
}) {
    const styles = STATUS_STYLES[status];
    return (
        <span
            className={cx(
                "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
                styles.badge,
                className,
            )}
        >
            <span
                aria-hidden="true"
                className={cx("size-1.5 rounded-full", styles.dot)}
            />
            {children ?? STATUS_LABEL[status]}
        </span>
    );
}

const SPARK_W = 120;
const SPARK_H = 32;

/** A tiny line chart. Stretches to the width of its container. */
export function Sparkline({
                              values,
                              status,
                              label = "Trend over time",
                              heightClass = "h-8",
                              className,
                          }: {
    values: readonly (number | null | undefined)[];
    /** Colours the line; defaults to your primary colour. */
    status?: Status;
    label?: string;
    /** Tailwind height class for the chart. Default "h-8". */
    heightClass?: string;
    /** Extra classes such as margins. */
    className?: string;
}) {
    const points = values.filter(
        (v) => typeof v === "number" && Number.isFinite(v),
    ).length;
    if (points < 2) return null;

    return (
        <svg
            viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={label}
            className={cx(
                heightClass,
                "w-full",
                status ? STATUS_STYLES[status].text : "text-primary",
                className,
            )}
        >
            <path
                d={sparklinePath(values, { width: SPARK_W, height: SPARK_H })}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}

/* ------------------------------------------------------------------ */
/* StatCard                                                            */
/* ------------------------------------------------------------------ */

function TrendChip({
                       trend,
                       goodWhen,
                   }: {
    trend: Trend;
    goodWhen: "up" | "down";
}) {
    const Icon =
        trend.direction === "up"
            ? ArrowUpRight
            : trend.direction === "down"
                ? ArrowDownRight
                : Minus;

    const tone =
        trend.direction === "flat"
            ? "text-muted-foreground"
            : trend.direction === goodWhen
                ? STATUS_STYLES.ok.text
                : STATUS_STYLES.critical.text;

    const sign = trend.change > 0 ? "+" : trend.change < 0 ? "−" : "";
    const text =
        trend.percent === null
            ? `${sign}${formatNumber(Math.abs(trend.change), { compact: true })}`
            : `${sign}${formatPercent(Math.abs(trend.percent))}`;

    return (
        <span
            className={cx(
                "inline-flex items-center gap-0.5 font-medium tabular-nums",
                tone,
            )}
        >
            <Icon className="size-3.5" aria-hidden="true" />
            {text}
        </span>
    );
}

export interface StatCardProps {
    label: string;
    /** Already formatted, e.g. formatBytes(...) or formatPercent(...). */
    value: ReactNode;
    /** Adds a status dot (with hidden text for screen readers) and colours the sparkline. */
    status?: Status;
    /** From trend(current, previous). */
    trend?: Trend;
    /** Which direction is an improvement: "down" for latency or errors. Default "up". */
    goodWhen?: "up" | "down";
    /** Small text after the trend, e.g. "vs last 24h". */
    hint?: ReactNode;
    icon?: ReactNode;
    /** Values for the little chart under the number. */
    sparkline?: readonly (number | null | undefined)[];
    loading?: boolean;
    size?: WidgetSize;
    className?: string;
}

export function StatCard({
                             label,
                             value,
                             status,
                             trend,
                             goodWhen = "up",
                             hint,
                             icon,
                             sparkline,
                             loading = false,
                             size = "quarter",
                             className,
                         }: StatCardProps) {
    return (
        <div
            className={cx(
                "min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm",
                SIZE_CLASS[size],
                className,
            )}
        >
            <div className="flex items-start justify-between gap-3">
                <p className="truncate text-sm text-muted-foreground">{label}</p>
                {status && !loading ? (
                    <>
                        <span
                            aria-hidden="true"
                            className={cx(
                                "mt-1.5 size-2 shrink-0 rounded-full",
                                STATUS_STYLES[status].dot,
                            )}
                        />
                        <span className="sr-only">
                            Status: {STATUS_LABEL[status]}
                        </span>
                    </>
                ) : (
                    icon && (
                        <span className="shrink-0 text-muted-foreground">
                            {icon}
                        </span>
                    )
                )}
            </div>

            <div className="mt-2">
                {loading ? (
                    <Skeleton className="h-9 w-24" />
                ) : (
                    <p className="truncate text-3xl font-bold tracking-tight tabular-nums">
                        {value}
                    </p>
                )}
            </div>

            {!loading && (trend || hint) && (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
                    {trend && <TrendChip trend={trend} goodWhen={goodWhen} />}
                    {hint && (
                        <span className="text-muted-foreground">{hint}</span>
                    )}
                </p>
            )}

            {loading && sparkline ? (
                <Skeleton className="mt-3 h-8 w-full" />
            ) : (
                sparkline && (
                    <Sparkline
                        values={sparkline}
                        status={status}
                        label={`${label} trend`}
                        className="mt-3"
                    />
                )
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Panel and Widget                                                    */
/* ------------------------------------------------------------------ */

export interface PanelProps {
    title?: string;
    description?: ReactNode;
    /** Shown at the right of the header, e.g. a button. */
    actions?: ReactNode;
    size?: WidgetSize;
    className?: string;
    children: ReactNode;
}

/** A bordered card with an optional header. Put anything inside. */
export function Panel({
                          title,
                          description,
                          actions,
                          size = "full",
                          className,
                          children,
                      }: PanelProps) {
    return (
        <section
            className={cx(
                "flex min-w-0 flex-col rounded-2xl border border-border bg-card shadow-sm",
                SIZE_CLASS[size],
                className,
            )}
        >
            {(title || actions) && (
                <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
                    <div className="min-w-0">
                        {title && (
                            <h3 className="truncate text-sm font-semibold">
                                {title}
                            </h3>
                        )}
                        {description && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                {description}
                            </p>
                        )}
                    </div>
                    {actions && <div className="shrink-0">{actions}</div>}
                </header>
            )}
            <div className="min-w-0 flex-1 p-5">{children}</div>
        </section>
    );
}

export interface WidgetProps<T> extends Omit<PanelProps, "children"> {
    data: T | undefined;
    loading?: boolean;
    error?: unknown;
    onRetry?: () => void;
    /** Fake data shaped like the real thing; rendered as a skeleton while loading. */
    placeholder?: T;
    /** Shown when there is no data. */
    empty?: ReactNode;
    isEmpty?: (data: T) => boolean;
    children: (data: T) => ReactNode;
}

/**
 * A Panel that handles loading, error and empty states for you (via DataView).
 * A failed refetch keeps showing the data you already have; the error screen
 * only appears when there is nothing to show.
 */
export function Widget<T>({
                              data,
                              loading,
                              error,
                              onRetry,
                              placeholder,
                              empty,
                              isEmpty,
                              children,
                              ...panel
                          }: WidgetProps<T>) {
    const failed = Boolean(error) && !loading && data === undefined;

    return (
        <Panel {...panel}>
            {failed ? (
                <ErrorState error={error} onRetry={onRetry} size="sm" />
            ) : (
                <DataView
                    data={data}
                    loading={loading}
                    placeholder={placeholder}
                    isEmpty={isEmpty}
                    empty={
                        empty ?? <EmptyState title="No data yet" size="sm" />
                    }
                >
                    {children}
                </DataView>
            )}
        </Panel>
    );
}

/* ------------------------------------------------------------------ */
/* Time range picker                                                   */
/* ------------------------------------------------------------------ */

export function TimeRangePicker({
                                    value,
                                    onChange,
                                    ranges = Object.keys(TIME_RANGES) as TimeRangeKey[],
                                }: {
    value: TimeRangeKey;
    onChange: (range: TimeRangeKey) => void;
    ranges?: TimeRangeKey[];
}) {
    return (
        <div
            role="group"
            aria-label="Time range"
            className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5"
        >
            {ranges.map((key) => {
                const active = key === value;
                return (
                    <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        title={TIME_RANGES[key].label}
                        onClick={() => onChange(key)}
                        className={cx(
                            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                            active
                                ? "bg-card text-foreground shadow-sm"
                                : "text-muted-foreground hover:text-foreground",
                        )}
                    >
                        {key}
                    </button>
                );
            })}
        </div>
    );
}