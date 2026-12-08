import { NextRequest } from "next/server";
import { requireOrg, requirePermission, inOrg } from "@/lib/auth-utils";
import {idempotent, internal, prismaIdempotencyStore, unauthorized} from "@serverpulse/shared";
import { route } from "@serverpulse/shared";
import { db } from "@/prisma/db";
import { z } from "zod";

const CreateServer = z.object({ name: z.string().min(1).default("New server") });

export const GET = route(async (req: Request) => {
    const { organizationId } = await requireOrg();
    try {
        const servers = await db.server.findMany({ where: inOrg(organizationId) });
        return servers;
    } catch (e) {
        throw internal("Failed to fetch servers", { cause: e });
    }
});

const handlerP = route({ body: CreateServer }, async ({ body }) => {
    const { organizationId } = await requirePermission({ server: ["create"] });
    const name = body.name ?? "New server";
    try {
        const server = await db.server.create({
            data: { name, organizationId, status: "PENDING" },
        });
        return server;
    } catch (e) {
        throw internal("Failed to create server", { cause: e });
    }
});

export const POST = (async (req: Request) =>
    idempotent(req, () => handlerP(req), {
        store: prismaIdempotencyStore({ table: db.idempotencyKey }),
    })) as typeof handlerP;