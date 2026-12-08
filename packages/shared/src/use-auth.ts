"use client";

import { useAsync } from "./use-async";
import { authClient } from "./auth-client";

export function useAuth() {
    const {
        data: session,
        loading,
        error,
        refetch,
    } = useAsync(
        async (signal) => {
            const result = await authClient.getSession({
                fetchOptions: {
                    signal,
                },
            });

            return result.data;
        },
        [],
    );

    const user = session?.user ?? null;

    const signOut = async () => {
        await authClient.signOut();
        await refetch();
    };

    return {
        user,
        session,
        isAuthenticated: !!user,
        isLoading: loading,
        error,
        refetch,
        signOut,
    };
}