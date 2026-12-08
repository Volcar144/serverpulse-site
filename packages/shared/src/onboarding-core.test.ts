import { describe, expect, it } from "vitest";
import {
    computeOnboarding,
    createOnboarding,
    EMPTY_ONBOARDING_STATE,
    memoryStore,
    parseOnboardingState,
    step,
    stores,
} from "./onboarding-core";

describe("onboarding-core", () => {
    it("parseOnboardingState handles string", () => {
        const s = parseOnboardingState(JSON.stringify({ dismissed: true, completed: false, remembered: ["a"] }));
        expect(s.dismissed).toBe(true);
        expect(s.remembered).toEqual(["a"]);
    });

    it("parseOnboardingState defaults on bad input", () => {
        expect(parseOnboardingState("not json")).toEqual(EMPTY_ONBOARDING_STATE);
        expect(parseOnboardingState(null)).toEqual(EMPTY_ONBOARDING_STATE);
    });

    it("computeOnboarding not ready until facts known", () => {
        const steps = [step<"a", { x: boolean }>("a", "A", (f) => f.x)];
        const view = computeOnboarding(steps, {}, EMPTY_ONBOARDING_STATE);
        expect(view.ready).toBe(false);
    });

    it("computeOnboarding completes when all done", () => {
        const steps = [step<"a", { x: boolean }>("a", "A", (f) => f.x)];
        const view = computeOnboarding(steps, { x: true }, EMPTY_ONBOARDING_STATE);
        expect(view.complete).toBe(true);
        expect(view.visible).toBe(false);
    });

    it("createOnboarding remembers via memory store", async () => {
        const steps = [step<"a", { x: boolean }>("a", "A", (f) => f.x)];
        const onboarding = createOnboarding({ steps, store: memoryStore() });
        const unsub = onboarding.subscribe(() => {});
        onboarding.setFacts({ x: true });
        // allow microtasks
        await new Promise((r) => setTimeout(r, 10));
        expect(onboarding.getSnapshot().complete).toBe(true);
        unsub();
    });

    it("stores alias works", () => {
        expect(typeof stores.memory).toBe("function");
        expect(typeof stores.local).toBe("function");
        expect(typeof stores.remote).toBe("function");
    });
});