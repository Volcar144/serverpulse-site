"use client";

import { useMutation } from "@serverpulse/shared";
import { api } from "@/lib/api-client";
import { consoleOnboarding, agentKey } from "@/lib/console-onboarding";
import { useActiveServer } from "@/components/active-server";

export function useCreateServer() {
    const { refetch } = useActiveServer();

    return useMutation<{ id: string; name: string }, { name: string }>(
        async (vars, { signal, idempotencyKey }) => {
            return api.post("/api/internal/v1/servers", {
                json: vars,
                signal,
                idempotencyKey,
            });
        },
        {
            onSuccess: async () => {
                await refetch();
            },
        },
    );
}