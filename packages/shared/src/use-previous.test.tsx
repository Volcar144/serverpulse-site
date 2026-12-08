/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { usePrevious } from "./use-previous";

describe("usePrevious", () => {
    it("returns previous value", () => {
        const { result, rerender } = renderHook(({ v }: { v: number }) => usePrevious(v), { initialProps: { v: 1 } });
        expect(result.current).toBeUndefined();
        rerender({ v: 2 });
        expect(result.current).toBe(1);
    });
});