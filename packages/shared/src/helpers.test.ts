import { describe, expect, it } from "vitest";
import { chunk, groupBy, omit, pick, slugify, unique, withTimeout, retry, sleep } from "./helpers";

describe("helpers", () => {
    it("unique removes duplicates", () => {
        expect(unique([1, 2, 2, 3])).toEqual([1, 2, 3]);
    });

    it("chunk splits array", () => {
        expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    });

    it("groupBy groups items", () => {
        const out = groupBy([{ t: "a", v: 1 }, { t: "b", v: 2 }, { t: "a", v: 3 }], (x) => x.t);
        expect(out.a).toHaveLength(2);
        expect(out.b).toHaveLength(1);
    });

    it("pick/omit", () => {
        const obj = { a: 1, b: 2, c: 3 };
        expect(pick(obj, ["a", "c"])).toEqual({ a: 1, c: 3 });
        expect(omit(obj, ["b"])).toEqual({ a: 1, c: 3 });
    });

    it("slugify", () => {
        expect(slugify("Hello World!")).toBe("hello-world");
    });

    it("withTimeout resolves", async () => {
        const r = await withTimeout(async () => "ok", 100);
        expect(r).toBe("ok");
    });

    it("withTimeout rejects on timeout", async () => {
        await expect(withTimeout(() => sleep(50), 1)).rejects.toThrow();
    });

    it("retry retries then succeeds", async () => {
        let n = 0;
        const r = await retry(async () => {
            n++;
            if (n < 2) throw new Error("fail");
            return "done";
        }, 3, 1);
        expect(r).toBe("done");
        expect(n).toBe(2);
    });
});