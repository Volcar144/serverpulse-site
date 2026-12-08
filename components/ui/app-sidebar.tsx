"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, CircleHelp, Plus, Server } from "lucide-react";

import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DataView, ErrorState, repeat } from "@/components/data-view";
import { api } from "@/lib/api-client";
import { authClient, useAuth, useAsync } from "@serverpulse/shared";

const APP_NAME = "Your Application";
const APP_SUBTITLE = "Management Console";
const SELECTED_SERVER_KEY = "selectedServerId";

type Servers = Awaited<ReturnType<typeof api.get<"/api/internal/v1/servers">>>;

// Fake rows shaped like the real data, so the skeleton matches the real layout.
// Defined once, outside the component, so it isn't rebuilt on every render.
const PLACEHOLDER_SERVERS = repeat(2, (i) => ({
    id: String(i),
    name: "Loading server",
})) as Servers;

/** The selected server id, remembered across page loads and navigation. */
function useStoredServerId() {
    const [id, setId] = useState<string | null>(null);

    useEffect(() => {
        try {
            setId(localStorage.getItem(SELECTED_SERVER_KEY));
        } catch {
            // storage can be blocked (private mode); the selection just won't persist
        }
    }, []);

    const select = useCallback((next: string) => {
        setId(next);
        try {
            localStorage.setItem(SELECTED_SERVER_KEY, next);
        } catch {
            // see above
        }
    }, []);

    return [id, select] as const;
}

export function AppSidebar() {
    const { session } = useAuth();
    const orgId = (session as any)?.session?.activeOrganizationId ?? null;

    const [storedId, selectServer] = useStoredServerId();

    const [orgs, setOrgs] = useState<any[]>([]);
    const [orgLoading, setOrgLoading] = useState(true);
    const [solo, setSolo] = useState(true);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await (authClient as any).organization.list();
                if (!cancelled) setOrgs(res?.data ?? res ?? []);
            } catch {
                if (!cancelled) setOrgs([]);
            } finally {
                if (!cancelled) setOrgLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    const showOrgSwitcher = orgs.length > 1 || (orgs.length === 1 && !solo);

    // Determine solo case: single org with single member
    useEffect(() => {
        if (orgs.length !== 1) { setSolo(false); return; }
        (async () => {
            try {
                const full = await (authClient as any).organization.getFullOrganization({ query: { organizationId: orgs[0].id } });
                const members = full?.data?.members ?? full?.members ?? [];
                setSolo(members.length <= 1);
            } catch {
                setSolo(false);
            }
        })();
    }, [orgs]);

    const switchOrg = async (id: string) => {
        await (authClient as any).organization.setActive({ organizationId: id });
        // reset selected server
        try { localStorage.removeItem(SELECTED_SERVER_KEY); } catch {}
        selectServer("");
        window.location.reload();
    };

    const {
        data: servers,
        error,
        loading,
        refetch,
    } = useAsync(
        (signal) => api.get("/api/internal/v1/servers", { signal }),
        [orgId],
    );

    const selectedServer =
        servers?.find((server) => server.id === storedId) ?? servers?.[0];

    const loadFailed = Boolean(error) && !servers;

    const triggerLabel =
        selectedServer?.name ??
        (loading
            ? "Loading…"
            : loadFailed
                ? "Couldn't load servers"
                : "Select server");

    return (
        <Sidebar>
            <SidebarHeader className="border-b border-sidebar-border p-3">
                {/* Brand */}
                <div className="flex h-16 items-center gap-3 px-2">
                    <Image
                        src="/SPIcon.svg"
                        alt=""
                        width={52}
                        height={52}
                        className="size-[52px] shrink-0 object-contain"
                        priority
                    />
                    <div className="min-w-0">
                        <p className="truncate text-sm font-bold tracking-tight">
                            {APP_NAME}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                            {APP_SUBTITLE}
                        </p>
                    </div>
                </div>

                {/* Organisation switcher (hidden in solo case) */}
                {showOrgSwitcher && (
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <SidebarMenuButton size="lg" className="gap-3" />
                                    }
                                >
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-sidebar-accent">
                                        <Server className="size-4" />
                                    </div>
                                    <div className="grid min-w-0 flex-1 text-left">
                                        <span className="text-xs text-muted-foreground">Organisation</span>
                                        <span className="truncate text-sm font-semibold">
                                            {orgs.find((o) => o.id === orgId)?.name ?? "Select organisation"}
                                        </span>
                                    </div>
                                    <ChevronDown className="ml-auto size-4 text-muted-foreground" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start" className="w-64 p-2">
                                    {orgs.map((org) => (
                                        <DropdownMenuItem key={org.id} onClick={() => switchOrg(org.id)} className="gap-3 rounded-lg p-2">
                                            <p className="min-w-0 flex-1 truncate text-sm font-medium">{org.name}</p>
                                            {org.id === orgId && <Check className="size-4 text-primary" />}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </SidebarMenuItem>
                    </SidebarMenu>
                )}

                {/* Workspace selector */}
                <SidebarMenu>
                    <SidebarMenuItem>
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={
                                    <SidebarMenuButton
                                        size="lg"
                                        className="gap-3"
                                    />
                                }
                            >
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-sidebar-accent">
                                    <Server className="size-4" />
                                </div>

                                <div className="grid min-w-0 flex-1 text-left">
                                    <span className="text-xs text-muted-foreground">
                                        Server
                                    </span>
                                    <span className="truncate text-sm font-semibold">
                                        {triggerLabel}
                                    </span>
                                </div>

                                <ChevronDown className="ml-auto size-4 text-muted-foreground" />
                            </DropdownMenuTrigger>

                            <DropdownMenuContent
                                align="start"
                                className="w-64 p-2"
                            >
                                <p className="px-2 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Your servers
                                </p>

                                {loadFailed ? (
                                    <ErrorState
                                        error={error}
                                        onRetry={refetch}
                                        size="sm"
                                    />
                                ) : (
                                    <DataView
                                        data={servers}
                                        loading={loading}
                                        onRetry={refetch}
                                        placeholder={PLACEHOLDER_SERVERS}
                                        empty={
                                            <DropdownMenuItem disabled>
                                                No servers found
                                            </DropdownMenuItem>
                                        }
                                    >
                                        {(items) => (
                                            <>
                                                {items.map((server) => (
                                                    <DropdownMenuItem
                                                        key={server.id}
                                                        onClick={() =>
                                                            selectServer(
                                                                server.id,
                                                            )
                                                        }
                                                        className="gap-3 rounded-lg p-2"
                                                    >
                                                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted">
                                                            <Server className="size-4 text-muted-foreground" />
                                                        </div>

                                                        <p className="min-w-0 flex-1 truncate text-sm font-medium">
                                                            {server.name}
                                                        </p>

                                                        {server.id ===
                                                            selectedServer?.id && (
                                                                <Check className="size-4 text-primary" />
                                                            )}
                                                    </DropdownMenuItem>
                                                ))}
                                            </>
                                        )}
                                    </DataView>
                                )}

                                <div className="my-2 border-t" />

                                <DropdownMenuItem
                                    className="gap-2 text-muted-foreground"
                                    disabled
                                >
                                    <Plus className="size-4" />
                                    Add server
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                {/* Add server-specific navigation here */}
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-border p-3">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            tooltip="Help"
                            className="text-muted-foreground"
                        >
                            <CircleHelp className="size-4" />
                            <span>Help &amp; Support</span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarFooter>
        </Sidebar>
    );
}