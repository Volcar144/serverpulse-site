"use client";

import { useState, type FormEvent } from "react";
import { useCreateServer } from "@/hooks/use-create-server";

interface CreateServerStepProps {
    /** Called after the server is created. Refetch the server list and select the new server here (or in useCreateServer's onSuccess). */
    onComplete?: () => void | Promise<void>;
    onBack?: () => void;
    hasPrevious?: boolean;
}

export function CreateServerStep({ onComplete, onBack, hasPrevious }: CreateServerStepProps) {
    const [serverName, setServerName] = useState("");
    // Stays true after success: the page moves on once the server list refreshes, and
    // until then the button must not be clickable again or you'd create a second server.
    const [created, setCreated] = useState(false);
    const createServer = useCreateServer();

    const name = serverName.trim();
    const busy = createServer.loading || created;

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!name || busy) return;

        const result = await createServer.run({ name });
        if (!result.ok) return; // createServer.error is shown below
        setCreated(true);
        await onComplete?.();
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
                <label htmlFor="serverName" className="text-sm font-medium">
                    Server name
                </label>
                <input
                    id="serverName"
                    name="serverName"
                    type="text"
                    placeholder="e.g. Survival Server"
                    value={serverName}
                    onChange={(e) => setServerName(e.target.value)}
                    required
                    maxLength={50}
                    autoComplete="off"
                    autoFocus
                    disabled={busy}
                    className="h-11 w-full rounded-lg border border-input bg-background px-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                />
                <p className="text-xs text-muted-foreground">
                    A name to help you identify this server. You can change it later.
                </p>
            </div>

            {createServer.error && (
                <div
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                >
                    {createServer.error.message}
                </div>
            )}

            <div className="flex items-center justify-between">
                {hasPrevious ? (
                    <button
                        type="button"
                        onClick={onBack}
                        className="rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
                    >
                        Back
                    </button>
                ) : (
                    <span />
                )}
                <button
                    type="submit"
                    disabled={busy || !name}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {createServer.loading ? (
                        <>
                            <span
                                aria-hidden="true"
                                className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                            />
                            Creating…
                        </>
                    ) : created ? (
                        "Server created"
                    ) : (
                        "Create server"
                    )}
                </button>
            </div>
        </form>
    );
}