import { z } from "zod";
import { db } from "@/prisma/db";
import { requireUser } from "@/lib/auth-utils";
import { route, ok } from "@serverpulse/shared";
import { unauthorized, internal } from "@serverpulse/shared";

const StateSchema = z.object({
    dismissed: z.boolean().optional(),
    completed: z.boolean().optional(),
    remembered: z.array(z.string()).optional(),
});

export const GET = route(async () => {
    const user = await requireUser();
    if (!user) throw unauthorized();
    try {
        const u = await db.user.findUnique({ where: { id: user.id }, select: { onboarding: true } });
        return { state: u?.onboarding ?? null };
    } catch (e) {
        throw internal("Failed to load onboarding", { cause: e });
    }
});

export const PUT = route({ body: StateSchema }, async ({ body }) => {
    const user = await requireUser();
    if (!user) throw unauthorized();
    try {
        await db.user.update({ where: { id: user.id }, data: { onboarding: body as any } });
        return { ok: true };
    } catch (e) {
        throw internal("Failed to save onboarding", { cause: e });
    }
});