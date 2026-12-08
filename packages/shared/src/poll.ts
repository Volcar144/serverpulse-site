/* ------------------------------------------------------------------ */
/* Generic polling helper                                             */
/* ------------------------------------------------------------------ */

export interface PollOptions<T> {
    /** Initial delay between calls in ms. Default 4000. */
    interval?: number;
    /** Cap for exponential backoff in ms. Default 30000. */
    maxInterval?: number;
    /** Backoff multiplier after each call. Default 1.5. */
    backoff?: number;
    /** Stop after this many calls (0 = unlimited). Default 0. */
    maxAttempts?: number;
    /** Return true to stop polling. */
    shouldStop?: (result: T) => boolean;
    /** Called on error; return true to stop polling. */
    onError?: (err: unknown) => boolean | void;
    /** External abort signal. */
    signal?: AbortSignal;
}

/**
 * Repeatedly call `fn` until `shouldStop` returns true, `maxAttempts` is reached,
 * or the signal is aborted. Returns the last result.
 *
 * @example
 * await poll(
 *   (signal) => api.get("/api/status", { signal }),
 *   { shouldStop: (r) => r.ready, interval: 2000 },
 * );
 */
export async function poll<T>(
    fn: (signal: AbortSignal) => Promise<T>,
    options: PollOptions<T> = {},
): Promise<T | undefined> {
    const {
        interval = 4000,
        maxInterval = 30000,
        backoff = 1.5,
        maxAttempts = 0,
        shouldStop,
        onError,
        signal,
    } = options;

    let delay = interval;
    let attempts = 0;
    let last: T | undefined;

    while (true) {
        if (signal?.aborted) return last;
        attempts++;
        const ctrl = new AbortController();
        const onAbort = () => ctrl.abort();
        signal?.addEventListener("abort", onAbort, { once: true });

        try {
            const res = await fn(ctrl.signal);
            if (ctrl.signal.aborted) return last;
            last = res;
            if (shouldStop?.(res)) return res;
        } catch (e) {
            if (ctrl.signal.aborted || signal?.aborted) return last;
            if (onError?.(e) === true) return last;
        } finally {
            signal?.removeEventListener("abort", onAbort);
        }

        if (maxAttempts > 0 && attempts >= maxAttempts) return last;

        await new Promise<void>((resolve) => {
            const t = setTimeout(resolve, delay);
            signal?.addEventListener("abort", () => { clearTimeout(t); resolve(); }, { once: true });
        });
        delay = Math.min(Math.round(delay * backoff), maxInterval);
    }
}