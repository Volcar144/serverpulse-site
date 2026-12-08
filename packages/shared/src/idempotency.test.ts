import { describe, expect, it } from "vitest";
import { idempotent } from "./idempotency";

describe("idempotency", () => {
    it("runs when no key", async () => {
        let calls = 0;
        const req = new Request("http://localhost/x");
        const res = await idempotent(req, async () => {
            calls++;
            return new Response("ok");
        });
        expect(res.status).toBe(200);
        expect(calls).toBe(1);
    });

    it("replays on same key", async () => {
        let calls = 0;
        const makeReq = () => new Request("http://localhost/y", { headers: { "Idempotency-Key": "k1" } });
        await idempotent(makeReq(), async () => { calls++; return new Response("first"); });
        const res2 = await idempotent(makeReq(), async () => { calls++; return new Response("second"); });
        const text = await res2.text();
        expect(text).toBe("first");
        expect(res2.headers.get("Idempotent-Replayed")).toBe("true");
        expect(calls).toBe(1);
    });

    it("rejects too-long key", async () => {
        const req = new Request("http://localhost/z", { headers: { "Idempotency-Key": "a".repeat(256) } });
        await expect(idempotent(req, async () => new Response("ok"))).rejects.toThrow();
    });
});