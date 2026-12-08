/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { createOnboarding, memoryStore, step } from "./onboarding-core";
import { useOnboardingSnapshot } from "./onboarding-react";

describe("onboarding-react", () => {
    it("returns snapshot", () => {
        const steps = [step<"a", { x: boolean }>("a", "A", (f) => f.x)];
        const c = createOnboarding({ steps, store: memoryStore() });
        const { result } = renderHook(() => useOnboardingSnapshot(c));
        expect(result.current.loaded).toBe(false);
    });
});