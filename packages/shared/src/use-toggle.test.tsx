/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useToggle } from "./use-toggle";

describe("useToggle", () => {
    it("toggles", () => {
        const { result } = renderHook(() => useToggle(false));
        expect(result.current[0]).toBe(false);
        act(() => result.current[1]());
        expect(result.current[0]).toBe(true);
        act(() => result.current[2](false));
        expect(result.current[0]).toBe(false);
    });
});