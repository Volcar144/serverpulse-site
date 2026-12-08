/**
 * auth-guards.ts (server only)
 *
 * The auth checks every route repeats, as typed one-liners:
 *
 *   const user = await requireUser();                   // 401 if signed out
 *   const admin = await requireRole("admin");           // 401 / 403
 *   const server = await orNotFound(                    // 404 if missing OR not yours
 *     db.server.findFirst({ where: ownedBy(user, { id }) }),
 *   );
 *
 * It doesn't know how you authenticate: you give createAuthGuards one function
 * that returns the current user, so it works with Better Auth, Auth.js, Clerk,
 * Supabase, your own sessions... and moves between projects unchanged.
 *
 * @example  Better Auth + Next.js (lib/guards.ts)
 *
 *   import { cache } from "react";
 *   import { headers } from "next/headers";
 *   import { auth } from "@/lib/auth";
 *   import { createAuthGuards } from "@/lib/auth-guards";
 *
 *   export const { optionalUser, requireUser, requireRole, requireVerified } = createAuthGuards({
 *     getUser: async () => (await auth.api.getSession({ headers: await headers() }))?.user,
 *     getRoles: (user) => user.role,          // "admin" or "admin,editor" or ["admin"]
 *     isVerified: (user) => user.emailVerified,
 *     memo: cache,                            // look the user up once per request
 *   });
 */

import { forbidden, internal, notFound, unauthorized } from "./errors";

export interface OrgContext {
    id: string;
    role?: string | null;
}

export interface AuthConfig<U extends { id: string }> {
    /** Return the signed-in user, or null/undefined when signed out. */
    getUser: () => Promise<U | null | undefined> | U | null | undefined;
    /** Roles of a user. A comma-separated string is split for you. */
    getRoles?: (user: U) => readonly string[] | string | null | undefined;
    isVerified?: (user: U) => boolean | null | undefined;
    /**
     * Return the active organisation for the user, or null/undefined.
     * Used by requireOrg().
     */
    getOrganization?: (user: U) => Promise<OrgContext | null | undefined> | OrgContext | null | undefined;
    /**
     * Check a permission for the user in their active organisation.
     * Return true/false (or a promise). Used by requirePermission().
     */
    checkPermission?: (
        user: U,
        org: OrgContext,
        permission: Record<string, string[]>,
    ) => Promise<boolean> | boolean;
    /**
     * Wrap getUser so it runs once per request, e.g. React's `cache`, so calling
     * requireUser() in a guard and again in the handler costs one lookup.
     */
    memo?: <F extends () => Promise<unknown>>(fn: F) => F;
}

export function createAuthGuards<U extends { id: string }>(config: AuthConfig<U>) {
    const load = async () => (await config.getUser()) ?? null;
    const getUser = config.memo ? config.memo(load) : load;

    /** The user, or null when signed out. For pages that work either way. */
    const optionalUser = (): Promise<U | null> => getUser();

    /** The user, or a 401. */
    async function requireUser(): Promise<U> {
        const user = await getUser();
        if (!user) throw unauthorized("Please sign in");
        return user;
    }

    /** The user if they have at least one of `roles` (401 if signed out, 403 if not). */
    async function requireRole(...roles: string[]): Promise<U> {
        if (!config.getRoles) throw internal("requireRole needs getRoles in createAuthGuards");
        const user = await requireUser();
        const raw = config.getRoles(user);
        const have = new Set(
            (typeof raw === "string" ? raw.split(",") : [...(raw ?? [])]).map((r) => r.trim()).filter(Boolean),
        );
        if (!roles.some((r) => have.has(r))) throw forbidden("You don't have access to this");
        return user;
    }

    /** The user if their email is verified (401 / 403). */
    async function requireVerified(): Promise<U> {
        if (!config.isVerified) throw internal("requireVerified needs isVerified in createAuthGuards");
        const user = await requireUser();
        if (!config.isVerified(user)) throw forbidden("Please verify your email first");
        return user;
    }

    /** The user + their active organisation (401 if signed out, 400/403 if none). */
    async function requireOrg(): Promise<{ user: U; organizationId: string; role: string | null }> {
        const user = await requireUser();
        if (!config.getOrganization) throw internal("requireOrg needs getOrganization in createAuthGuards");
        const org = await config.getOrganization(user);
        if (!org?.id) throw forbidden("No active organisation");
        return { user, organizationId: org.id, role: org.role ?? null };
    }

    /** Throws 403 unless the user has the given permission in their active org. */
    async function requirePermission(permission: Record<string, string[]>): Promise<{ user: U; organizationId: string; role: string | null }> {
        const ctx = await requireOrg();
        if (!config.checkPermission) throw internal("requirePermission needs checkPermission in createAuthGuards");
        const ok = await config.checkPermission(ctx.user, { id: ctx.organizationId, role: ctx.role }, permission);
        if (!ok) throw forbidden("You don't have permission to do that");
        return ctx;
    }

    return { optionalUser, requireUser, requireRole, requireVerified, requireOrg, requirePermission };
}

/* ------------------------------------------------------------------ */
/* Ownership                                                           */
/* ------------------------------------------------------------------ */

/**
 * Add "belongs to this user" to a query's `where`, keeping it fully typed.
 * The field defaults to `userId`.
 *
 *   db.server.findFirst({ where: ownedBy(user, { id }) })
 *   db.project.findMany({ where: ownedBy(user, {}, "ownerId") })
 */
export function ownedBy<W extends object, K extends string = "userId">(
    user: { id: string },
    where?: W,
    field?: K,
): W & Record<K, string> {
    return { ...(where as W), [field ?? "userId"]: user.id } as W & Record<K, string>;
}

/**
 * Add "belongs to this organisation" to a query's `where`, the org counterpart
 * of ownedBy. Defaults to the `organizationId` field.
 */
export function inOrg<W extends object, K extends string = "organizationId">(
    organizationId: string,
    where?: W,
    field?: K,
): W & Record<K, string> {
    return { ...(where as W), [field ?? "organizationId"]: organizationId } as W & Record<K, string>;
}

/**
 * Await a lookup and throw a 404 if it found nothing. Because the lookup
 * already filtered by owner, "not yours" and "doesn't exist" look identical
 * to the caller, so ids can't be probed.
 */
export async function orNotFound<T>(
    lookup: PromiseLike<T | null | undefined> | T | null | undefined,
    message = "Not found",
): Promise<T> {
    const value = await lookup;
    if (value === null || value === undefined) throw notFound(message);
    return value;
}

/** For a row you already fetched: 404 unless it belongs to the user. */
export function assertOwns<T extends object, K extends string = "userId">(
    user: { id: string },
    resource: T | null | undefined,
    field?: K,
    message = "Not found",
): T {
    const owner = resource ? (resource as Record<string, unknown>)[field ?? "userId"] : undefined;
    if (!resource || owner !== user.id) throw notFound(message);
    return resource;
}