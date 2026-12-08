import type { OnboardingState, OnboardingStore } from "./onboarding-core";
import { parseOnboardingState } from "./onboarding-core";

export interface PrismaOnboardingStoreOptions {
    /** Load the raw stored value for the current user (column or row). Return null/undefined if none. */
    load: (prisma: any) => Promise<unknown>;
    /** Persist the onboarding state for the current user. */
    save: (prisma: any, state: OnboardingState) => Promise<void>;
}

/**
 * Wrap a Prisma client into an OnboardingStore.
 *
 * @example
 * const store = prismaOnboardingStore(prisma, {
 *   load: (db) => db.user.findUnique({ where: { id: userId }, select: { onboarding: true } })
 *                    .then((u) => u?.onboarding),
 *   save: (db, state) => db.user.update({ where: { id: userId }, data: { onboarding: state } }),
 * });
 * const onboarding = createOnboarding({ steps, store });
 */
export function prismaOnboardingStore(prisma: any, options: PrismaOnboardingStoreOptions): OnboardingStore {
    return {
        async load() {
            try {
                return parseOnboardingState(await options.load(prisma));
            } catch {
                return { dismissed: false, completed: false, remembered: [] };
            }
        },
        async save(state) {
            try {
                await options.save(prisma, state);
            } catch {
                /* best effort */
            }
        },
    };
}