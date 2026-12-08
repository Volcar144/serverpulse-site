import { NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { requireOrg, inOrg } from "@/lib/auth-utils";
import { randomBytes } from "crypto";
import { createHash } from "crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const ratelimit = new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(5, "1 m"), // 5 attempts per IP per minute
});

export async function POST(req: NextRequest) {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const {success, reset} = await ratelimit.limit(ip)

    if(!success) {
        const retryAfterSeconds = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
        return NextResponse.json(
            { error: "rate_limited" },
            { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
        );
    }

    interface registerBody {
        id: string;
    }
    let parsed: registerBody;
    try {
        parsed = await req.json() as registerBody;
    } catch (err) {
        return NextResponse.json({ error: "Unable to parse body" }, { status: 400 });
    }
    if (!parsed?.id || typeof parsed.id !== "string" || parsed.id.trim() === "") {
        return NextResponse.json({ error: "Missing or invalid 'id' in body" }, { status: 400 });
    }

    try{
        const { organizationId } = await requireOrg();
        const server = await db.server.findFirst({ where: inOrg(organizationId, { id: parsed.id }) });
        if(!server){
            return NextResponse.json({ error: "Unable to find server with that id"}, {status: 404})
        }

        if(server.status == "ACTIVE"){
            return NextResponse.json({ error: "Server is already linked" }, { status:422 })
        }

        const secretKey = "sp_secret_" + randomBytes(32).toString("base64url")
        const keyHash:string = createHash('sha256').update(secretKey).digest('base64')

        await db.server.update({ where: { id: parsed.id }, data: { keyHash: keyHash, status: "ACTIVE" } });

        return NextResponse.json({secret: secretKey, server_name: server.name, server_id: server.id })
    } catch(err){
        console.log(err)
        const { errorResponse, isAppError } = await import("@serverpulse/shared");
        if (isAppError(err)) return errorResponse(err) as any;
        return NextResponse.json({ error: "Internal error occurred while processing db records" }, {status:500})
    }
}