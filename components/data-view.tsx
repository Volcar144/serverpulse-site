"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { toAppError, type AppError } from "@serverpulse/shared";
import { EmptyState } from "./empty-state";

/**
 * data-view.tsx
 *
 *  - Skeleton:     a manual placeholder block (<Skeleton className="h-4 w-32" />).
 *  - AutoSkeleton: wrap real content; while `loading`, every text/image/input in it
 *                  becomes a shimmering block in the exact same layout.
 *  - ErrorState:   shows an AppError's message if userFacing, else a generic one.
 *  - DataView:     loading -> error -> empty -> data, in one component.
 */

/* ------------------------------------------------------------------ */
/* Skeleton (manual)                                                   */
/* ------------------------------------------------------------------ */

export function Skeleton({ className = "" }: { className?: string }) {
    return (
        <div
            aria-hidden="true"
            className={`animate-pulse rounded-md bg-muted ${className}`}
        />
    );
}

/* ------------------------------------------------------------------ */
/* AutoSkeleton                                                        */
/* ------------------------------------------------------------------ */

const MEDIA = new Set(["img", "svg", "video", "canvas", "iframe"]);
const FIELD = new Set(["input", "textarea", "select"]);

function hasOwnText(el: Element): boolean {
    return Array.from(el.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && Boolean(n.textContent?.trim()),
    );
}

/** Tag every text / media / field element so CSS can turn it into a block. */
function mark(root: HTMLElement) {
    for (const el of Array.from(root.querySelectorAll("*"))) {
        const name = el.localName;
        if (name === "style" || name === "script") continue;
        if (name !== "svg" && el.closest("svg")) continue; // inner parts of an svg
        if (MEDIA.has(name)) el.setAttribute("data-sk", "media");
        else if (FIELD.has(name)) el.setAttribute("data-sk", "field");
        else if (hasOwnText(el)) el.setAttribute("data-sk", "text");
    }
}

function unmark(root: HTMLElement) {
    root.querySelectorAll("[data-sk]").forEach((el) => el.removeAttribute("data-sk"));
}

const SKELETON_CSS = `
@keyframes auto-sk { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }
[data-auto-skeleton="pending"] { visibility: hidden; }
[data-auto-skeleton="loading"] { pointer-events: none; user-select: none; }
[data-auto-skeleton] [data-sk] {
  background: linear-gradient(90deg, rgba(128,128,128,.16) 25%, rgba(128,128,128,.32) 50%, rgba(128,128,128,.16) 75%) !important;
  background-size: 200% 100% !important;
  animation: auto-sk 1.4s ease-in-out infinite;
  box-shadow: none !important;
  color: transparent !important;
  -webkit-text-fill-color: transparent !important;
  text-shadow: none !important;
}
[data-auto-skeleton] [data-sk="text"] { border-radius: 6px; }
[data-auto-skeleton] [data-sk="field"]::placeholder { color: transparent !important; }
[data-auto-skeleton] [data-sk="media"] { object-fit: none !important; object-position: -99999px 0 !important; }
[data-auto-skeleton] svg[data-sk] > * { opacity: 0 !important; }
@media (prefers-reduced-motion: reduce) { [data-auto-skeleton] [data-sk] { animation: none; } }
`;

/**
 * Renders `children` normally when not loading. While loading, it still renders
 * them (so the layout is identical, no shift) but masks all text, images and inputs
 * as shimmering blocks. Feed it placeholder data so there is something to measure.
 */
export function AutoSkeleton({ loading, children }: { loading: boolean; children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    const [marked, setMarked] = useState(false);

    // Runs after every render so newly rendered content is masked before paint.
    useLayoutEffect(() => {
        const root = ref.current;
        if (!root) return;
        if (loading) {
            mark(root);
            setMarked(true);
        } else if (marked) {
            unmark(root);
            setMarked(false);
        }
    });

    return (
        <>
            {loading && <style>{SKELETON_CSS}</style>}
            <div
                ref={ref}
                style={{ display: "contents" }}
                aria-busy={loading || undefined}
                data-auto-skeleton={loading ? (marked ? "loading" : "pending") : undefined}
            >
                {children}
            </div>
        </>
    );
}

/** Build fake list data: repeat(3, (i) => ({ id: String(i), name: "Server name" })) */
export function repeat<T>(n: number, make: (index: number) => T): T[] {
    return Array.from({ length: n }, (_, i) => make(i));
}

/* ------------------------------------------------------------------ */
/* ErrorState                                                          */
/* ------------------------------------------------------------------ */

const WarningIcon = () => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-full w-full"
    >
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
    </svg>
);

function titleFor(error: AppError): string {
    if (error.code === "NETWORK_ERROR") return "You appear to be offline";
    if (error.status === 401) return "Please sign in";
    if (error.status === 403) return "No access";
    if (error.status === 404) return "Not found";
    if (error.status === 429) return "Slow down a moment";
    return "Something went wrong";
}

export interface ErrorStateProps {
    /** An AppError, or anything caught. Unknown values are treated as generic failures. */
    error: unknown;
    onRetry?: () => void;
    title?: string;
    size?: "sm" | "md";
    bordered?: boolean;
    className?: string;
}

export function ErrorState({ error, onRetry, title, size, bordered, className }: ErrorStateProps) {
    const appError = toAppError(error);
    // toPayload() already swaps in a generic message when the error isn't userFacing.
    const message = appError.toPayload().error.message;

    return (
        <EmptyState
            icon={<WarningIcon />}
            title={title ?? titleFor(appError)}
            description={message}
            size={size}
            bordered={bordered}
            className={className}
            action={
                onRetry && (
                    <button
                        type="button"
                        onClick={onRetry}
                        className="rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
                    >
                        Try again
                    </button>
                )
            }
        />
    );
}

/* ------------------------------------------------------------------ */
/* DataView                                                            */
/* ------------------------------------------------------------------ */

export interface DataViewProps<T> {
    data: T | undefined;
    /** True while fetching. The skeleton only shows when there is no data yet. */
    loading?: boolean;
    error?: unknown;
    /**
     * Fake data shaped like the real thing. It is rendered through `children` and
     * auto-skeletonised while loading, so the skeleton always matches the real layout.
     */
    placeholder?: T;
    /** Used while loading when there is no `placeholder`. */
    skeleton?: ReactNode;
    /** Shown when the data is empty. */
    empty?: ReactNode;
    /** Defaults to: null/undefined or an empty array. */
    isEmpty?: (data: T) => boolean;
    onRetry?: () => void;
    children: (data: T) => ReactNode;
}

const defaultIsEmpty = (d: unknown) => d == null || (Array.isArray(d) && d.length === 0);

export function DataView<T>({
                                data,
                                loading = false,
                                error,
                                placeholder,
                                skeleton,
                                empty,
                                isEmpty = defaultIsEmpty,
                                onRetry,
                                children,
                            }: DataViewProps<T>) {
    // 1. Loading (first load only; refetches keep showing the old data)
    if (loading && data === undefined) {
        if (placeholder !== undefined) {
            return <AutoSkeleton loading>{children(placeholder)}</AutoSkeleton>;
        }
        return (
            skeleton ?? (
                <div className="space-y-3">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                </div>
            )
        );
    }

    // 2. Error
    if (error) return <ErrorState error={error} onRetry={onRetry} />;

    // 3. Empty
    if (data === undefined || isEmpty(data)) {
        return <>{empty ?? <EmptyState title="Nothing here yet" />}</>;
    }

    // 4. Data
    return <>{children(data)}</>;
}