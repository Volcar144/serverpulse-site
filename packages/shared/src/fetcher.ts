import { apiFetch } from "./api";

/** A fetcher compatible with SWR / React Query that unwraps `{ data }`. */
export const jsonFetcher = <T = unknown>(url: string): Promise<T> => apiFetch<T>(url);

/** Fetcher that returns the raw Response, useful for custom parsing. */
export const rawFetcher = (url: string, init?: RequestInit): Promise<Response> => fetch(url, init);