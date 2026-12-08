import { requirePermission, inOrg } from "@/lib/auth-utils";
import { db } from "@/prisma/db";
import { route, idempotent, prismaIdempotencyStore } from "@serverpulse/shared";
import {internal, notFound, unauthorized} from "@serverpulse/shared";

const handler = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const { organizationId } = await requirePermission({ server: ["view"] });
    const { id } = await params;
    let server;
    try {
        server = await db.server.findFirst({ where: inOrg(organizationId, { id }) });
    } catch (e) {
        throw internal("Failed to fetch server", { cause: e });
    }

    if (!server) throw notFound("Server not found");

    return { reported: server.status != "PENDING"};
});

// Wrap with idempotency while preserving the route's data type for the client.
export const GET = (async (req: Request, ctx?: { params: Promise<{ id: string }> }) =>
    idempotent(req, () => handler(req, ctx as any), {
        store: prismaIdempotencyStore({ table: db.idempotencyKey }),
    })) as typeof handler;