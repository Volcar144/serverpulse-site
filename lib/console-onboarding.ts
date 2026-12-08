import { api } from "@/lib/api-client";
import { authClient } from "@serverpulse/shared";
import { createOnboarding, step, stores } from "@serverpulse/shared";

export interface ConsoleFacts {
    /** Has the user completed their profile (name, role, where they found us)? */
    hasProfile: boolean;
    /** Number of organisations the user belongs to. */
    orgCount: number | undefined;
    /** Number of servers in the active organisation. */
    serverCount: number | undefined;
    /** Has the active server's agent ever reported a sample? */
    agentReported: boolean;
}

export type ConsoleStepId = "name-and-role" | "create-server" | "connect-agent";

export const CONSOLE_STEPS = [
    step<ConsoleStepId, ConsoleFacts>("name-and-role", "Complete your profile", (f) => f.hasProfile,
        "Add your name, role, and tell us where you found us."),
    step<ConsoleStepId, ConsoleFacts>("create-server", "Add your server",
        (f) => (f.serverCount === undefined ? undefined : f.serverCount > 0),
        "Register your Minecraft server to get its agent key."),
    step<ConsoleStepId, ConsoleFacts>("connect-agent", "Connect the plugin",
        (f) => (f.serverCount === 0 ? false : f.agentReported),
        "Install the plugin on your server. Stats appear within seconds of its first report."),
] as const;

export const consoleOnboarding = createOnboarding<ConsoleStepId, ConsoleFacts>({
    steps: CONSOLE_STEPS,
    store: stores.remote(
        async () => {
            try {
                const res = await api.get("/api/internal/v1/onboarding");
                return (res as { state?: unknown }).state ?? null;
            } catch {
                return null;
            }
        },
        async (state) => {
            try {
                await api.put("/api/internal/v1/onboarding", { json: state });
            } catch {
                /* best effort */
            }
        },
    ),
});

/** Remembered-flag key for "this server's agent has reported". */
export const agentKey = (serverId: string) => `agent:${serverId}`;