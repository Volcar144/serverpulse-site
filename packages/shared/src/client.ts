/**
 * client.ts
 *
 * A typed API client where the URL decides the types:
 *
 *   const servers = await api.get("/api/servers");
 *   //    ^? whatever the GET handler in app/api/servers/route.ts returns
 *
 *   await api.post("/api/servers", { json: { name: "Main" } });
 *   //                               ^ checked against the route's body schema
 *
 * It needs a `Routes` type mapping URL -> route module. You can write that by
 * hand, or generate it with scripts/gen-routes.mjs (recommended).
 */

import { apiFetch, type ApiInit, type Jsonify, type RouteBody, type RouteData } from "./api";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** URL -> route module (e.g. `typeof import("./app/api/servers/route")`). */
export type AnyRoutes = Record<string, object>;

/** Paths whose route module exports a handler for method M. */
type PathsFor<R, M extends Method> = {
    [P in keyof R & string]: M extends keyof R[P] ? P : never;
}[keyof R & string];

type HandlerOf<R, P, M extends Method> = P extends keyof R
    ? M extends keyof R[P]
        ? R[P][M]
        : never
    : never;

/** "/api/servers/:id/files/:name" -> "id" | "name" */
type PathParams<P extends string> = P extends `${string}:${infer N}/${infer Rest}`
    ? N | PathParams<`/${Rest}`>
    : P extends `${string}:${infer N}`
        ? N
        : never;

type QueryValue = string | number | boolean | null | undefined;

type CallInit<H, P extends string> = Omit<ApiInit, "json" | "method" | "body"> & {
    /** Appended as ?a=1&b=2. null/undefined values are skipped. */
    query?: Record<string, QueryValue>;
} & ([PathParams<P>] extends [never]
    ? unknown
    : { /** Values for :params in the path. */ params: Record<PathParams<P>, string | number> }) &
    ([RouteBody<H>] extends [undefined] ? unknown : { json: Jsonify<RouteBody<H>> });

type InitRequired<H, P extends string> = [PathParams<P>] extends [never]
    ? [RouteBody<H>] extends [undefined]
        ? false
        : true
    : true;

type ArgsFor<H, P extends string> = InitRequired<H, P> extends true
    ? [init: CallInit<H, P>]
    : [init?: CallInit<H, P>];

/* ------------------------------------------------------------------ */
/* Implementation                                                      */
/* ------------------------------------------------------------------ */

export function createApi<R extends AnyRoutes>(baseUrl = "") {
    const make =
        <M extends Method>(method: M) =>
            <P extends PathsFor<R, M>>(
                path: P,
                ...args: ArgsFor<HandlerOf<R, P, M>, P & string>
            ): Promise<RouteData<HandlerOf<R, P, M>>> => {
                const { params, query, ...init } = (args[0] ?? {}) as ApiInit & {
                    params?: Record<string, string | number>;
                    query?: Record<string, QueryValue>;
                };

                let url =
                    baseUrl +
                    (path as string).replace(/:([A-Za-z0-9_]+)/g, (_, key: string) =>
                        encodeURIComponent(String(params?.[key])),
                    );

                if (query) {
                    const qs = new URLSearchParams();
                    for (const [k, v] of Object.entries(query)) if (v != null) qs.set(k, String(v));
                    const s = qs.toString();
                    if (s) url += `?${s}`;
                }

                return apiFetch<RouteData<HandlerOf<R, P, M>>>(url, { ...init, method });
            };

    return {
        get: make("GET"),
        post: make("POST"),
        put: make("PUT"),
        patch: make("PATCH"),
        delete: make("DELETE"),
    };
}