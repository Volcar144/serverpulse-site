/* ------------------------------------------------------------------ */
/* Global configuration                                               */
/* ------------------------------------------------------------------ */

export interface SharedConfig {
    /** Default locale for formatting helpers. */
    locale?: string;
    /** Default onboarding storage key. */
    onboardingKey?: string;
}

const defaults: SharedConfig = {};

let current: SharedConfig = { ...defaults };

/** Merge partial config into the global shared config. */
export function configure(patch: Partial<SharedConfig>): void {
    current = { ...current, ...patch };
}

/** Read the current global shared config. */
export function getConfig(): Readonly<SharedConfig> {
    return current;
}

/** Reset to defaults (useful in tests). */
export function resetConfig(): void {
    current = { ...defaults };
}