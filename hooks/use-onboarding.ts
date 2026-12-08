"use client";

/**
 * use-onboarding.ts
 *
 * Feeds consoleOnboarding the facts this app already has:
 *   - email verified  -> Better Auth session (no extra request)
 *   - server count    -> useActiveServer() (no extra request)
 *   - agent reported  -> GET /api/internal/v1/servers/:id/status, one indexed
 *                        query, only until the first report, then never again
 *
 *   const onboarding = useOnboarding();
 *   if (!onboarding.visible) return null;
 *   onboarding.steps.map(...)   // render however you like
 *   onboarding.dismiss()
 */

import { useEffect, useState } from "react";

import { useActiveServer } from "@/components/active-server";
import { api } from "@/lib/api-client";
import { authClient } from "@serverpulse/shared";
import { agentKey, consoleOnboarding } from "@/lib/console-onboarding";
import { useOnboardingSnapshot, useOnboardingFacts, usePolling } from "@serverpulse/shared";
import {useAuth} from "@serverpulse/shared";

const FIRST_CHECK_MS = 4_000;
const MAX_CHECK_MS = 30_000;

export function useOnboarding() {
    const view = useOnboardingSnapshot(consoleOnboarding);
    const { session, isLoading } = useAuth()
    const { servers, server, loading: serversLoading } = useActiveServer();
    const serverId = server?.id;

    /* ---- facts we already have ----------------------------------------- */
    const hasProfile = isLoading || !session ? undefined : Boolean(session.user.name);
    const serverCount = serversLoading ? undefined : (servers?.length ?? 0);
    const [orgCount, setOrgCount] = useState<number | undefined>(1);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await (authClient as any).organization.list();
                if (!cancelled) setOrgCount((res?.data ?? res ?? []).length || 1);
            } catch {
                if (!cancelled) setOrgCount(1);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    useOnboardingFacts(consoleOnboarding, { hasProfile: !!hasProfile, orgCount, serverCount }, [hasProfile, orgCount, serverCount]);

    /* ---- the one fact that needs a query -------------------------------- */
    const [notYetFor, setNotYetFor] = useState<string | null>(null);
    const reported = !!serverId && view.state.remembered.includes(agentKey(serverId));
    const checking = view.loaded && !!serverId && !view.state.completed && !view.state.dismissed && !reported;

    usePolling(
        async (signal) => {
            if (!serverId) return true;
            try {
                const res = await api.get("/api/internal/v1/servers/:id/status", {
                    params: { id: serverId },
                    signal,
                }) as { reported?: boolean };
                if (signal.aborted) return false;
                if (res?.reported) {
                    consoleOnboarding.remember(agentKey(serverId));
                    return true;
                }
                setNotYetFor(serverId);
            } catch {
                if (signal.aborted) return false;
            }
            return false;
        },
        { enabled: checking && !!serverId, interval: FIRST_CHECK_MS, maxInterval: MAX_CHECK_MS, backoff: 1.5 },
    );

    useOnboardingFacts(consoleOnboarding, {
        agentReported: !serverId ? false : reported ? true : false,
    }, [serverId, reported, notYetFor]);

    return {
        ...view,
        dismiss: consoleOnboarding.dismiss,
        reopen: consoleOnboarding.reopen,
    };
}