"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";

import { api } from "@/lib/api-client";
import { useAuth } from "@serverpulse/shared";
import type { AppError } from "@serverpulse/shared";
import { useAsync } from "@serverpulse/shared";

/**
 * The user's servers and which one is active, shared by the whole app: the
 * sidebar selector changes it, and pages (like the dashboard) read it.
 *
 * Wrap your layout once:
 *   <ActiveServerProvider>
 *     <SidebarProvider>...</SidebarProvider>
 *   </ActiveServerProvider>
 *
 * Then anywhere below it:
 *   const { server, selectServer } = useActiveServer();
 */

const STORAGE_KEY = "selectedServerId";

type Servers = Awaited<ReturnType<typeof api.get<"/api/internal/v1/servers">>>;
export type ServerSummary = NonNullable<Servers> extends readonly (infer T)[] ? T : never;

export interface ActiveServerValue {
    servers: Servers | undefined;
    /**
     * The active server: the saved one if it still exists, otherwise the first.
     * undefined while loading, or when the user has no servers.
     */
    server: ServerSummary | undefined;
    selectServer: (id: string) => void;
    /** True until the server list and the saved choice are both known. */
    loading: boolean;
    /** Only set when there is no list to show (a failed refetch keeps the old list). */
    error: AppError | undefined;
    refetch: () => void;
}

const ActiveServerContext = createContext<ActiveServerValue | null>(null);

export function ActiveServerProvider({ children }: { children: ReactNode }) {
    const { session } = useAuth();
    const orgId = (session as any)?.session?.activeOrganizationId ?? null;
    const storageKey = orgId ? `${STORAGE_KEY}:${orgId}` : STORAGE_KEY;

    const [storedId, setStoredId] = useState<string | null>(null);
    const [storageRead, setStorageRead] = useState(false);

    useEffect(() => {
        setStoredId(null);
        setStorageRead(false);
        try {
            setStoredId(orgId ? localStorage.getItem(`${STORAGE_KEY}:${orgId}`) : localStorage.getItem(STORAGE_KEY));
        } catch {
            // storage can be blocked (private mode); the choice just won't persist
        }
        setStorageRead(true);
    }, [orgId]);

    const selectServer = useCallback((id: string) => {
        setStoredId(id);
        try {
            localStorage.setItem(storageKey, id);
        } catch {
            // see above
        }
    }, [storageKey]);

    const {
        data: servers,
        error,
        loading,
        refetch,
    } = useAsync(
        (signal) => api.get("/api/internal/v1/servers", { signal }),
        [orgId],
    );

    const server = storageRead
        ? (servers?.find((s) => s.id === storedId) ?? servers?.[0])
        : undefined;

    const value = useMemo<ActiveServerValue>(
        () => ({
            servers,
            server,
            selectServer,
            loading: loading || !storageRead,
            error: servers ? undefined : error,
            refetch,
        }),
        [servers, server, selectServer, loading, storageRead, error, refetch],
    );

    return (
        <ActiveServerContext.Provider value={value}>
            {children}
        </ActiveServerContext.Provider>
    );
}

export function useActiveServer(): ActiveServerValue {
    const value = useContext(ActiveServerContext);
    if (!value) {
        throw new Error("useActiveServer must be used inside <ActiveServerProvider>");
    }
    return value;
}