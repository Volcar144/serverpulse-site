"use client";

import { useCallback, useEffect, useState } from "react";
import { parseError, type AppError } from "./errors";

export function useAsync<T>(fn: (signal: AbortSignal) => Promise<T>, deps: unknown[] = []) {
    const [data, setData] = useState<T>();
    const [error, setError] = useState<AppError>();
    const [loading, setLoading] = useState(true);
    const [nonce, setNonce] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(undefined);

        fn(controller.signal)
            .then((result) => {
                if (controller.signal.aborted) return;
                setData(result);
                setLoading(false);
            })
            .catch(async (e) => {
                if (controller.signal.aborted) return;
                const parsed = await parseError(e);
                if (controller.signal.aborted) return;
                setError(parsed);
                setLoading(false);
            });

        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [...deps, nonce]);

    const refetch = useCallback(() => setNonce((n) => n + 1), []);

    return { data, error, loading, refetch, setData };
}