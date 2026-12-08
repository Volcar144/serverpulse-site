"use client";

import { useCallback, useState } from "react";

export function useLocalStorage<T>(key: string, initial: T): [T, (value: T | ((prev: T) => T)) => void, () => void] {
    const [stored, setStored] = useState<T>(() => {
        if (typeof window === "undefined") return initial;
        try {
            const raw = window.localStorage.getItem(key);
            return raw != null ? (JSON.parse(raw) as T) : initial;
        } catch {
            return initial;
        }
    });

    const setValue = useCallback((value: T | ((prev: T) => T)) => {
        setStored((prev) => {
            const next = typeof value === "function" ? (value as (p: T) => T)(prev) : value;
            try {
                window.localStorage.setItem(key, JSON.stringify(next));
            } catch {
                /* ignore */
            }
            return next;
        });
    }, [key]);

    const remove = useCallback(() => {
        try {
            window.localStorage.removeItem(key);
        } catch {
            /* ignore */
        }
        setStored(initial);
    }, [key, initial]);

    return [stored, setValue, remove];
}