export interface StepDef<Id extends string, Facts> {
    id: Id;
    title: string;
    description?: string;
    isDone: (facts: Partial<Facts>) => boolean | undefined;
}

export type StepStatus = "done" | "current" | "todo";

export interface OnboardingStep<Id extends string> {
    id: Id;
    title: string;
    description?: string;
    status: StepStatus;
}

export interface OnboardingView<Id extends string> {
    ready: boolean;
    visible: boolean;
    complete: boolean;
    steps: OnboardingStep<Id>[];
    current: Id | null;
    doneCount: number;
    total: number;
}

export interface OnboardingState {
    dismissed: boolean;
    completed: boolean;
    remembered: string[];
}

export const EMPTY_ONBOARDING_STATE: OnboardingState = { dismissed: false, completed: false, remembered: [] };

export interface OnboardingSnapshot<Id extends string> extends OnboardingView<Id> {
    loaded: boolean;
    state: OnboardingState;
}

export interface OnboardingStore {
    load(): Promise<OnboardingState>;
    save(state: OnboardingState): Promise<void>;
}

export function computeOnboarding<Id extends string, Facts>(
    steps: readonly StepDef<Id, Facts>[],
    facts: Partial<Facts>,
    state: OnboardingState,
    skip: readonly Id[] = [],
): OnboardingView<Id> {
    const defs = steps.filter((s) => !skip.includes(s.id));
    const strip = ({ isDone: _, ...rest }: StepDef<Id, Facts>) => rest;

    if (state.completed) {
        return {
            ready: true,
            visible: false,
            complete: true,
            steps: defs.map((s) => ({ ...strip(s), status: "done" as const })),
            current: null,
            doneCount: defs.length,
            total: defs.length,
        };
    }

    const done = defs.map((s) => s.isDone(facts));
    const ready = done.every((d) => d !== undefined);
    const firstOpen = done.findIndex((d) => d !== true);
    const complete = ready && firstOpen === -1;

    return {
        ready,
        complete,
        visible: ready && !complete && !state.dismissed,
        steps: defs.map((s, i) => ({
            ...strip(s),
            status: done[i] === true ? "done" : i === firstOpen ? "current" : "todo",
        })),
        current: firstOpen === -1 ? null : defs[firstOpen].id,
        doneCount: done.filter((d) => d === true).length,
        total: defs.length,
    };
}

const MAX_REMEMBERED = 50;

export function parseOnboardingState(raw: unknown): OnboardingState {
    let value = raw;
    if (typeof raw === "string") {
        try {
            value = JSON.parse(raw);
        } catch {
            return { ...EMPTY_ONBOARDING_STATE };
        }
    }
    if (!value || typeof value !== "object") return { ...EMPTY_ONBOARDING_STATE };
    const v = value as Record<string, unknown>;
    return {
        dismissed: v.dismissed === true,
        completed: v.completed === true,
        remembered: Array.isArray(v.remembered)
            ? v.remembered.filter((x): x is string => typeof x === "string").slice(-MAX_REMEMBERED)
            : [],
    };
}

export function localStorageStore(key = "onboarding"): OnboardingStore {
    return {
        async load() {
            try {
                return parseOnboardingState(localStorage.getItem(key));
            } catch {
                return { ...EMPTY_ONBOARDING_STATE };
            }
        },
        async save(state) {
            try {
                localStorage.setItem(key, JSON.stringify(state));
            } catch {
                /* private mode / quota */
            }
        },
    };
}

export function memoryStore(initial: Partial<OnboardingState> = {}): OnboardingStore {
    let current: OnboardingState = { ...EMPTY_ONBOARDING_STATE, ...initial };
    return {
        async load() {
            return { ...current, remembered: [...current.remembered] };
        },
        async save(state) {
            current = { ...state, remembered: [...state.remembered] };
        },
    };
}

export function functionStore(
    load: () => Promise<unknown> | unknown,
    save: (state: OnboardingState) => Promise<void> | void,
): OnboardingStore {
    return {
        async load() {
            try {
                return parseOnboardingState(await load());
            } catch {
                return { ...EMPTY_ONBOARDING_STATE };
            }
        },
        async save(state) {
            try {
                await save(state);
            } catch {
                /* best effort */
            }
        },
    };
}

/* ------------------------------------------------------------------ */
/* Convenience helpers                                                 */
/* ------------------------------------------------------------------ */

/** Build a step with less boilerplate. */
export function step<Id extends string, Facts>(
    id: Id,
    title: string,
    isDone: StepDef<Id, Facts>["isDone"],
    description?: string,
): StepDef<Id, Facts> {
    return { id, title, isDone, description };
}

/** Grouped store factories, for a shorter `store: stores.local()`. */
export const stores = {
    local: localStorageStore,
    memory: memoryStore,
    remote: functionStore,
};

export interface OnboardingConfig<Id extends string, Facts> {
    steps: readonly StepDef<Id, Facts>[];
    store?: OnboardingStore;
    skip?: readonly Id[];
    initialFacts?: Partial<Facts>;
}

export interface OnboardingController<Id extends string, Facts> {
    getSnapshot(): OnboardingSnapshot<Id>;
    subscribe(listener: () => void): () => void;
    setFacts(patch: Partial<Facts>): void;
    dismiss(): void;
    reopen(): void;
    remember(key: string): void;
    isRemembered(key: string): boolean;
    
}

export function createOnboarding<Id extends string, Facts>(
    config: OnboardingConfig<Id, Facts>,
): OnboardingController<Id, Facts> {
    const store = config.store ?? localStorageStore();
    const listeners = new Set<() => void>();

    let facts: Partial<Facts> = { ...config.initialFacts };
    let state: OnboardingState = EMPTY_ONBOARDING_STATE;
    let loaded = false;
    let started = false;
    let snapshot: OnboardingSnapshot<Id>;

    const persist = () => void store.save(state);

    const recompute = () => {
        let view = computeOnboarding(config.steps, facts, state, config.skip);

        if (loaded && view.ready && view.complete && !state.completed) {
            state = { ...state, completed: true };
            persist();
            view = computeOnboarding(config.steps, facts, state, config.skip);
        }

        snapshot = { ...view, ready: loaded && view.ready, visible: loaded && view.visible, loaded, state };
        listeners.forEach((l) => l());
    };

    const start = () => {
        if (started) return;
        started = true;
        store.load().then(
            (s) => {
                state = {
                    dismissed: s.dismissed || state.dismissed,
                    completed: s.completed || state.completed,
                    remembered: [...new Set([...s.remembered, ...state.remembered])].slice(-MAX_REMEMBERED),
                };
                loaded = true;
                recompute();
            },
            () => {
                loaded = true;
                recompute();
            },
        );
    };

    const update = (patch: Partial<OnboardingState>) => {
        state = { ...state, ...patch };
        persist();
        recompute();
    };

    snapshot = { ...computeOnboarding(config.steps, facts, state, config.skip), ready: false, visible: false, loaded: false, state };

    return {
        getSnapshot: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            start();
            return () => void listeners.delete(listener);
        },
        setFacts(patch) {
            const keys = Object.keys(patch) as (keyof Facts)[];
            if (keys.every((k) => Object.is(facts[k], patch[k]))) return;
            facts = { ...facts, ...patch };
            recompute();
        },
        dismiss: () => update({ dismissed: true }),
        reopen: () => update({ dismissed: false }),
        remember(key) {
            if (state.remembered.includes(key)) return;
            update({ remembered: [...state.remembered, key].slice(-MAX_REMEMBERED) });
        },
        isRemembered: (key) => state.remembered.includes(key),
    };
}

