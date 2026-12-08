import { describe, expect, it } from "vitest";
import { createAuthGuards, ownedBy, orNotFound, assertOwns } from "./auth-guards";

describe("auth-guards", () => {
    const guards = createAuthGuards<{ id: string; role: string; emailVerified: boolean }>({
        getUser: async () => ({ id: "u1", role: "admin", emailVerified: true }),
        getRoles: (u) => u.role,
        isVerified: (u) => u.emailVerified,
    });

    it("requireUser returns user", async () => {
        const u = await guards.requireUser();
        expect(u.id).toBe("u1");
    });

    it("requireRole passes", async () => {
        const u = await guards.requireRole("admin");
        expect(u.id).toBe("u1");
    });

    it("requireRole throws for missing role", async () => {
        await expect(guards.requireRole("superadmin")).rejects.toThrow();
    });

    it("ownedBy adds userId", () => {
        const w = ownedBy({ id: "u1" }, { id: "s1" });
        expect((w as any).userId).toBe("u1");
        expect((w as any).id).toBe("s1");
    });

    it("orNotFound returns value", async () => {
        const v = await orNotFound(Promise.resolve({ id: "x" }));
        expect(v.id).toBe("x");
    });

    it("orNotFound throws on null", async () => {
        await expect(orNotFound(Promise.resolve(null))).rejects.toThrow();
    });

    it("assertOwns passes owner", () => {
        const r = assertOwns({ id: "u1" }, { id: "s1", userId: "u1" });
        expect(r.id).toBe("s1");
    });

    it("assertOwns throws non-owner", () => {
        expect(() => assertOwns({ id: "u1" }, { id: "s1", userId: "u2" })).toThrow();
    });
});