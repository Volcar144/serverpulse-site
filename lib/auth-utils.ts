import { auth } from "@/lib/auth.ts";
import { headers } from "next/headers";
import { createAuthGuards } from "@serverpulse/shared";
import { db } from "@/prisma/db";

const guards = createAuthGuards({
    getUser: async () => (await auth.api.getSession({ headers: await headers() }))?.user ?? null,
    getRoles: (user: any) => (user as any).role,
    isVerified: (user: any) => (user as any).emailVerified,
    getOrganization: async (user: any) => {
        const session = await auth.api.getSession({ headers: await headers() });
        const orgId = (session as any)?.session?.activeOrganizationId;
        if (!orgId) return null;
        const member = await db.member.findFirst({ where: { userId: user.id, organizationId: orgId } });
        return member ? { id: orgId, role: member.role } : null;
    },
    checkPermission: async (_user, org, permission) => {
        try {
            const res = await auth.api.hasPermission({
                headers: await headers(),
                body: { permissions: permission as any },
            });
            return Boolean((res as any)?.success ?? (res as any));
        } catch {
            return false;
        }
    },
    memo: (fn) => {
        // React cache not available here; passthrough
        return fn;
    },
});

export const { optionalUser, requireUser, requireRole, requireVerified, requireOrg, requirePermission } = guards;

export { ownedBy, orNotFound, assertOwns, inOrg } from "@serverpulse/shared";