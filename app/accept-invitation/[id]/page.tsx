"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@serverpulse/shared";

export default function AcceptInvitationPage({ params }: { params: { id: string } }) {
    const router = useRouter();
    const [status, setStatus] = useState<"loading" | "accepted" | "error" | "signin">("loading");
    const [message, setMessage] = useState("");

    useEffect(() => {
        const run = async () => {
            const session = await (authClient as any).getSession();
            if (!session?.data?.user) {
                setStatus("signin");
                return;
            }
            try {
                await (authClient as any).organization.acceptInvitation({ invitationId: params.id });
                setStatus("accepted");
                setTimeout(() => router.push("/app"), 1500);
            } catch (e: any) {
                setStatus("error");
                setMessage(e?.message ?? "Failed to accept invitation");
            }
        };
        run();
    }, [params.id, router]);

    if (status === "signin") {
        return (
            <div className="p-6">
                <p>Please sign in or sign up to accept this invitation.</p>
                <a href={`/auth/login?returnTo=/accept-invitation/${params.id}`} className="text-primary underline">Sign in</a>
            </div>
        );
    }
    if (status === "loading") return <div className="p-6">Accepting invitation…</div>;
    if (status === "accepted") return <div className="p-6">Invitation accepted. Redirecting…</div>;
    return <div className="p-6 text-destructive">{message}</div>;
}