/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useMutation } from "./use-mutation";

describe("useMutation", () => {
    it("runs and sets success", async () => {
        const { result } = renderHook(() => useMutation(async (vars: { n: number }) => vars.n * 2));
        let r: any;
        await act(async () => {
            r = await result.current.run({ n: 3 });
        });
        expect(r.ok).toBe(true);
        expect(r.data).toBe(6);
        expect(result.current.status).toBe("success");
        expect(result.current.data).toBe(6);
    });

    it("captures error", async () => {
        const { result } = renderHook(() => useMutation(async () => { throw new Error("boom"); }));
        let r: any;
        await act(async () => {
            r = await result.current.run(undefined as any);
        });
        expect(r.ok).toBe(false);
        expect(result.current.status).toBe("error");
        expect(result.current.error?.message).toBe("boom");
    });
});