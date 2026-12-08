/* ------------------------------------------------------------------ */
/* Environment guards                                                  */
/* ------------------------------------------------------------------ */

export const isBrowser = typeof window !== "undefined";
export const isServer = !isBrowser;

export const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms));

/* ------------------------------------------------------------------ */
/* Numbers / arrays                                                   */
/* ------------------------------------------------------------------ */

export function unique<T>(arr: readonly T[]): T[] {
    return Array.from(new Set(arr));
}

export function chunk<T>(arr: readonly T[], size: number): T[][] {
    if (size <= 0) return [];
    const out: T[][] = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
}

export function groupBy<T, K extends string | number>(arr: readonly T[], key: (item: T) => K): Record<K, T[]> {
    const out = {} as Record<K, T[]>;
    for (const item of arr) {
        const k = key(item);
        (out[k] ??= []).push(item);
    }
    return out;
}

/* ------------------------------------------------------------------ */
/* Objects                                                            */
/* ------------------------------------------------------------------ */

export function pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> {
    const out = {} as Pick<T, K>;
    for (const k of keys) if (k in obj) out[k] = obj[k];
    return out;
}

export function omit<T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Omit<T, K> {
    const set = new Set(keys as readonly (string | number | symbol)[]);
    const out = {} as Omit<T, K>;
    for (const k of Object.keys(obj) as (keyof T)[]) {
        if (!set.has(k as any)) (out as any)[k] = obj[k];
    }
    return out;
}

/* ------------------------------------------------------------------ */
/* Strings                                                            */
/* ------------------------------------------------------------------ */

export function slugify(input: string): string {
    return input
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export function capitalize(input: string): string {
    return input.length === 0 ? input : input[0].toUpperCase() + input.slice(1);
}

/* ------------------------------------------------------------------ */
/* Async                                                              */
/* ------------------------------------------------------------------ */

/** Run `fn` with a timeout; rejects with an Error if it takes too long. */
export async function withTimeout<T>(fn: () => Promise<T>, ms: number, message = "Timed out"): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
    });
    try {
        return await Promise.race([fn(), timeout]);
    } finally {
        if (timer) clearTimeout(timer);
    }
}

/** Retry an async function with exponential backoff. */
export async function retry<T>(
    fn: () => Promise<T>,
    attempts = 3,
    baseDelayMs = 200,
): Promise<T> {
    let last: unknown;
    for (let i = 0; i < attempts; i++) {
        try {
            return await fn();
        } catch (e) {
            last = e;
            if (i < attempts - 1) await sleep(baseDelayMs * 2 ** i);
        }
    }
    throw last;
}