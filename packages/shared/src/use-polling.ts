"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface UsePollingOptions {
    /** Initial delay between calls in ms. Default 4000. */
    interval?: number;
    /** Cap for backoff in ms. Default 30000. */
    maxInterval?: number;
    /** Backoff multiplier. Default 1.5. */
    backoff?: number;
    /** Whether polling is active. Default true. */
    enabled?: boolean;
}

/**
 * Run `fn` on a timer with exponential backoff. Returns a `stop` function.
 *
 * @example
 * const { stop } = usePolling(async (signal) => {
 *   const res = await api.get("/api/status", { signal });
 *   if (res.ready) stop();
 * }, { enabled: checking, interval: 4000 });
 */
export function usePolling(
    fn: (signal: AbortSignal) => Promise<boolean | void> | boolean | void,
    options: UsePollingOptions = {},
): { stop: () => void } {
    const { interval = 4000, maxInterval = 30000, backoff = 1.5, enabled = true } = options;
    const [running, setRunning] = useState(enabled);
    const fnRef = useRef(fn);
    fnRef.current = fn;

    const stop = useCallback(() => setRunning(false), []);

    useEffect(() => {
        if (!running || !enabled) return;
        const ctrl = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        let delay = interval;

        const tick = async () => {
            if (ctrl.signal.aborted) return;
            let shouldStop = false;
            if (document.visibilityState === "visible") {
                try {
                    const r = await fnRef.current(ctrl.signal);
                    if (r === true) shouldStop = true;
                } catch {
                    if (ctrl.signal.aborted) return;
                }
            }
            if (ctrl.signal.aborted) return;
            if (shouldStop) { setRunning(false); return; }
            delay = Math.min(Math.round(delay * backoff), maxInterval);
            timer = setTimeout(tick, delay);
        };

        void tick();
        return () => {
            ctrl.abort();
            if (timer) clearTimeout(timer);
        };
    }, [running, enabled, interval, maxInterval, backoff]);

    return { stop };
}