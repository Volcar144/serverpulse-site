/**
 * idempotency.ts (server only)
 *
 * Makes a route safe to call twice with the same `Idempotency-Key` header.
 *
 * Default store is in-memory (single process). Pass `options.store` to back it
 * with Redis/Prisma/etc. for multi-instance deployments.
 */

import { badRequest, errorResponse } from "./errors";

interface StoredResponse {
    status: number;
    statusText: string;
    headers: [string, string][];
    body: string | null;
}

export interface IdempotencyEntry {
    expires: number;
    status: number;
    statusText: string;
    headers: [string, string][];
    body: string | null;
}

export interface IdempotencyStore {
    get(key: string): Promise<IdempotencyEntry | undefined> | IdempotencyEntry | undefined;
    set(key: string, entry: IdempotencyEntry): Promise<void> | void;
    delete(key: string): Promise<void> | void;
}

const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

function rebuild(entry: IdempotencyEntry, replayed: boolean): Response {
    const headers = new Headers(entry.headers);
    if (replayed) headers.set("Idempotent-Replayed", "true");
    return new Response(NULL_BODY_STATUSES.has(entry.status) ? null : entry.body, {
        status: entry.status,
        statusText: entry.statusText,
        headers,
    });
}

/* ------------------------------------------------------------------ */
/* Memory store (default)                                              */
/* ------------------------------------------------------------------ */

const memory = new Map<string, { expires: number; result: Promise<StoredResponse> }>();

function purgeExpiredMemory(now: number) {
    for (const [key, entry] of memory) {
        if (entry.expires <= now) memory.delete(key);
    }
}

export function memoryIdempotencyStore(): IdempotencyStore {
    return {
        async get(key) {
            const e = memory.get(key);
            if (!e) return undefined;
            const now = Date.now();
            if (e.expires <= now) {
                memory.delete(key);
                return undefined;
            }
            const stored = await e.result;
            return { expires: e.expires, ...stored };
        },
        async set(key, entry) {
            // Re-wrap as a resolved promise for the in-memory shape is not needed;
            // memory store is only used directly when no persistent store given.
            // Here we keep a simple resolved entry by storing a resolved promise.
            memory.set(key, {
                expires: entry.expires,
                result: Promise.resolve({
                    status: entry.status,
                    statusText: entry.statusText,
                    headers: entry.headers,
                    body: entry.body,
                }),
            });
        },
        async delete(key) {
            memory.delete(key);
        },
    };
}

/* ------------------------------------------------------------------ */
/* Prisma store                                                        */
/* ------------------------------------------------------------------ */

export interface PrismaIdempotencyStoreOptions {
    /** Prisma delegate, e.g. prisma.idempotencyKey */
    table: any;
    /** Column/field holding the key. Default "key". */
    keyField?: string;
    /** Column holding expiry date. Default "expiresAt". */
    expiresField?: string;
    /** Column holding the JSON payload. Default "payload". */
    payloadField?: string;
}

/**
 * Expects a table with at least: key (string, unique), expiresAt (DateTime),
 * payload (String, JSON-encoded StoredResponse).
 */
export function prismaIdempotencyStore(options: PrismaIdempotencyStoreOptions): IdempotencyStore {
    const keyField = options.keyField ?? "key";
    const expiresField = options.expiresField ?? "expiresAt";
    const payloadField = options.payloadField ?? "payload";
    const table = options.table;

    return {
        async get(key) {
            try {
                const row = await table.findUnique({ where: { [keyField]: key } });
                if (!row) return undefined;
                const expires = new Date(row[expiresField]).getTime();
                if (expires <= Date.now()) {
                    await table.delete({ where: { [keyField]: key } }).catch(() => undefined);
                    return undefined;
                }
                const parsed = JSON.parse(row[payloadField]);
                return { expires, ...parsed };
            } catch {
                return undefined;
            }
        },
        async set(key, entry) {
            const payload = JSON.stringify({
                status: entry.status,
                statusText: entry.statusText,
                headers: entry.headers,
                body: entry.body,
            });
            const data = {
                [keyField]: key,
                [expiresField]: new Date(entry.expires),
                [payloadField]: payload,
            };
            try {
                if (typeof table.upsert === "function") {
                    await table.upsert({
                        where: { [keyField]: key },
                        create: data,
                        update: { [expiresField]: data[expiresField], [payloadField]: payload },
                    });
                } else {
                    await table.create({ data }).catch(async () => {
                        await table.update({ where: { [keyField]: key }, data: { [expiresField]: data[expiresField], [payloadField]: payload } });
                    });
                }
            } catch {
                /* best effort */
            }
        },
        async delete(key) {
            try {
                await table.delete({ where: { [keyField]: key } });
            } catch {
                /* ignore */
            }
        },
    };
}

/* ------------------------------------------------------------------ */
/* idempotent()                                                        */
/* ------------------------------------------------------------------ */

export interface IdempotentOptions {
    scope?: string;
    ttlMs?: number;
    /** Persistent store for cross-instance replay. Defaults to in-memory. */
    store?: IdempotencyStore;
}

export async function idempotent(
    req: Request,
    run: () => Promise<Response> | Response,
    options: IdempotentOptions = {},
): Promise<Response> {
    const header = req.headers.get("Idempotency-Key");
    if (!header) return run();
    if (header.length > 255) throw badRequest("Idempotency-Key is too long");

    const now = Date.now();
    const key = [options.scope ?? "", req.method, new URL(req.url).pathname, header].join("|");
    const ttl = options.ttlMs ?? 24 * 60 * 60 * 1000;
    const persistent = options.store;

    // Check persistent store (cross-instance).
    if (persistent) {
        const existing = await persistent.get(key);
        if (existing && existing.expires > now) {
            return rebuild(existing, true);
        }
        if (existing) await persistent.delete(key);
    }

    // In-memory dedup within this process.
    purgeExpiredMemory(now);
    const memExisting = memory.get(key);
    if (memExisting && memExisting.expires > now) {
        return rebuild(await memExisting.result.then((s) => ({ expires: memExisting.expires, ...s })), true);
    }
    if (memExisting) memory.delete(key);

    const result = (async (): Promise<StoredResponse> => {
        let res: Response;
        try {
            res = await run();
        } catch (err) {
            res = errorResponse(err);
        }
        const text = await res.clone().text();
        return {
            status: res.status,
            statusText: res.statusText,
            headers: Array.from(res.headers.entries()),
            body: text === "" ? null : text,
        };
    })();

    memory.set(key, { expires: now + ttl, result });

    try {
        const stored = await result;
        if (stored.status >= 500) {
            memory.delete(key);
            if (persistent) await persistent.delete(key);
            return rebuild({ expires: now + ttl, ...stored }, false);
        }
        const entry: IdempotencyEntry = { expires: now + ttl, ...stored };
        if (persistent) await persistent.set(key, entry);
        return rebuild(entry, false);
    } catch (err) {
        memory.delete(key);
        if (persistent) await persistent.delete(key);
        throw err;
    }
}