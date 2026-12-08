"use client";

import { useAsync } from "./use-async";
import { apiFetch } from "./api";
import type { ApiInit } from "./api";

/**
 * Convenience hook for fetching a URL with the shared apiFetch.
 *
 * @example
 * const { data, error, loading, refetch } = useFetch<User[]>("/api/users");
 */
export function useFetch<T>(url: string, init?: ApiInit, deps: unknown[] = []) {
    return useAsync<T>((signal) => apiFetch<T>(url, { ...init, signal }), deps);
}