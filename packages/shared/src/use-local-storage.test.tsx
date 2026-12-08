/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useLocalStorage } from "./use-local-storage";

describe("useLocalStorage", () => {
    it("stores and retrieves", () => {
        window.localStorage.clear();
        const { result } = renderHook(() => useLocalStorage("k", 0));
        expect(result.current[0]).toBe(0);
        act(() => result.current[1](5));
        expect(result.current[0]).toBe(5);
        expect(JSON.parse(window.localStorage.getItem("k")!)).toBe(5);
        act(() => result.current[2]());
        expect(result.current[0]).toBe(0);
    });
});