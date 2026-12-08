"use client";

import { useEffect } from "react";
import { useSyncExternalStore } from "react";

import type { OnboardingController, OnboardingSnapshot } from "./onboarding-core";

export function useOnboardingSnapshot<Id extends string, Facts>(
    controller: OnboardingController<Id, Facts>,
): OnboardingSnapshot<Id> {
    return useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
}

/**
 * Keep an onboarding controller's facts in sync with values that change over time.
 *
 * @example
 * const view = useOnboardingSnapshot(onboarding);
 * useOnboardingFacts(onboarding, { emailVerified, serverCount }, [emailVerified, serverCount]);
 */
export function useOnboardingFacts<Id extends string, Facts>(
    controller: OnboardingController<Id, Facts>,
    patch: Partial<Facts>,
    deps: unknown[] = [],
): void {
    useEffect(() => {
        controller.setFacts(patch);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [controller, ...deps]);
}