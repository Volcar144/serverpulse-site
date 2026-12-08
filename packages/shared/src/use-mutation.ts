"use client";

/**
 * use-mutation.ts
 *
 * The write-side partner to useAsync: run something when the user *does* a
 * thing (submit, delete, toggle), and track loading / error / data.
 *
 *   const createServer = useMutation(
 *     (vars: { name: string }, { signal, idempotencyKey }) =>
 *       api.post("/api/internal/v1/servers", { json: vars, signal, idempotencyKey }),
 *     { onSuccess: () => refetch() },
 *   );
 *
 *   <button disabled={createServer.loading}
 *           onClick={() => createServer.run({ name: "Main" })}>Create</button>
 *   {createServer.error && <p>{createServer.error.message}</p>}
 *
 *   const result = await createServer.run({ name });   // never throws
 *   if (!result.ok) return;                            // result.error is an AppError
 *
 * Extras: double-click protection, a fresh Idempotency-Key per run (so retries
 * are safe), optimistic updates with automatic rollback, cancel(), and no state
 * updates after unmount.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Result } from "./api";
import { AppError, parseError } from "./errors";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface MutationContext {
    /** Aborted by cancel() (and on unmount if abortOnUnmount is set). */
    signal: AbortSignal;
    /** New for every run(). Pass it to apiFetch/api.post so retries can't double-submit. */
    idempotencyKey: string;
}

export interface MutationOptions<TData, TVars> {
    /**
     * Runs right before the request. Apply your optimistic update here and
     * return a function that undoes it; it's called automatically if the request fails.
     */
    onMutate?: (vars: TVars) => void | (() => void);
    onSuccess?: (data: TData, vars: TVars) => void | Promise<void>;
    onError?: (error: AppError, vars: TVars) => void;
    onSettled?: (result: Result<TData>, vars: TVars) => void;
    /** While a run is in flight, further run() calls return that same promise. Default true. */
    ignoreWhileLoading?: boolean;
    /** Abort the request when the component unmounts. Default false (the write still happens server-side). */
    abortOnUnmount?: boolean;
}

export type MutationStatus = "idle" | "loading" | "success" | "error";

export interface MutationState<TData> {
    status: MutationStatus;
    data: TData | undefined;
    error: AppError | undefined;
}

const IDLE: MutationState<never> = { status: "idle", data: undefined, error: undefined };

const newKey = () =>
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const isAbort = (e: unknown) => (e instanceof DOMException || e instanceof Error) && e.name === "AbortError";

/* ------------------------------------------------------------------ */
/* Runner: the logic, with no React in it                              */
/* ------------------------------------------------------------------ */

export interface MutationRunner<TData, TVars> {
    run(vars: TVars): Promise<Result<TData>>;
    cancel(): void;
    reset(): void;
    /** Swap in the latest function/options (called every render by the hook). */
    update(fn: MutationFn<TData, TVars>, options?: MutationOptions<TData, TVars>): void;
    /** Stop notifying (unmount). */
    dispose(): void;
}

export type MutationFn<TData, TVars> = (vars: TVars, ctx: MutationContext) => Promise<TData>;

export function createMutationRunner<TData, TVars>(
    initialFn: MutationFn<TData, TVars>,
    initialOptions: MutationOptions<TData, TVars> | undefined,
    onChange: (state: MutationState<TData>) => void,
): MutationRunner<TData, TVars> {
    let fn = initialFn;
    let options = initialOptions ?? {};
    let counter = 0;
    let controller: AbortController | null = null;
    let inflight: Promise<Result<TData>> | null = null;
    let disposed = false;
    let current: MutationState<TData> = IDLE;

    const set = (next: MutationState<TData>) => {
        current = next;
        if (!disposed) onChange(next);
    };

    const run = (vars: TVars): Promise<Result<TData>> => {
        if (inflight && options.ignoreWhileLoading !== false) return inflight;

        const id = ++counter;
        const ctrl = new AbortController();
        controller = ctrl;
        const isLatest = () => id === counter;

        set({ status: "loading", data: current.data, error: undefined });

        const promise = (async (): Promise<Result<TData>> => {
            let rollback: void | (() => void) = undefined;
            let result: Result<TData>;
            try {
                rollback = options.onMutate?.(vars);
                const data = await fn(vars, { signal: ctrl.signal, idempotencyKey: newKey() });
                result = { ok: true, data };
            } catch (e) {
                const error = ctrl.signal.aborted || isAbort(e)
                    ? new AppError("Request cancelled", { status: 499, userFacing: false, cause: e })
                    : await parseError(e);
                result = { ok: false, error };
            }

            if (!result.ok) {
                try {
                    if (typeof rollback === "function") rollback();
                } catch (e) {
                    console.error("useMutation: rollback failed", e);
                }
            }

            const cancelled = !result.ok && result.error.status === 499 && ctrl.signal.aborted;
            if (isLatest()) {
                if (result.ok) set({ status: "success", data: result.data, error: undefined });
                else if (cancelled) set({ status: "idle", data: current.data, error: undefined });
                else set({ status: "error", data: current.data, error: result.error });
            }

            if (!cancelled) {
                try {
                    if (result.ok) await options.onSuccess?.(result.data, vars);
                    else options.onError?.(result.error, vars);
                    options.onSettled?.(result, vars);
                } catch (e) {
                    console.error("useMutation: callback threw", e);
                }
            }
            return result;
        })().finally(() => {
            if (inflight === promise) inflight = null;
        });

        inflight = promise;
        return promise;
    };

    return {
        run,
        cancel() {
            controller?.abort();
        },
        reset() {
            counter++; // orphan any run still in flight
            inflight = null;
            set(IDLE);
        },
        update(nextFn, nextOptions) {
            fn = nextFn;
            options = nextOptions ?? {};
        },
        dispose() {
            disposed = true;
            if (options.abortOnUnmount) controller?.abort();
        },
    };
}

/* ------------------------------------------------------------------ */
/* Hook                                                                */
/* ------------------------------------------------------------------ */

export interface UseMutation<TData, TVars> extends MutationState<TData> {
    loading: boolean;
    /** Runs the mutation. Never throws: you get { ok, data } or { ok: false, error }. */
    run: (vars: TVars) => Promise<Result<TData>>;
    /** Like run, but throws the AppError (for try/catch style code). */
    runOrThrow: (vars: TVars) => Promise<TData>;
    cancel: () => void;
    /** Back to idle, clearing data and error. */
    reset: () => void;
}

export function useMutation<TData, TVars = void>(
    fn: MutationFn<TData, TVars>,
    options?: MutationOptions<TData, TVars>,
): UseMutation<TData, TVars> {
    const [state, setState] = useState<MutationState<TData>>(IDLE);

    const runnerRef = useRef<MutationRunner<TData, TVars> | null>(null);
    if (runnerRef.current === null) {
        runnerRef.current = createMutationRunner(fn, options, setState);
    }
    const runner = runnerRef.current;
    runner.update(fn, options); // always the latest closure, with no stale-callback bugs

    useEffect(() => () => runner.dispose(), [runner]);

    const run = useCallback((vars: TVars) => runner.run(vars), [runner]);
    const runOrThrow = useCallback(
        async (vars: TVars) => {
            const result = await runner.run(vars);
            if (!result.ok) throw result.error;
            return result.data;
        },
        [runner],
    );
    const cancel = useCallback(() => runner.cancel(), [runner]);
    const reset = useCallback(() => runner.reset(), [runner]);

    return useMemo(
        () => ({ ...state, loading: state.status === "loading", run, runOrThrow, cancel, reset }),
        [state, run, runOrThrow, cancel, reset],
    );
}