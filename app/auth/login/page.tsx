import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { PlayerChart } from "@/components/player-chart";
import {ModeToggle} from "@/components/ui/theme-toggle.tsx";

export const metadata: Metadata = {
    title: "Sign in",
};

export default function LoginPage() {
    return (
        <div className="grid min-h-screen min-[900px]:grid-cols-[1.1fr_1fr]">
            <aside className="hero-glow hidden flex-col justify-between overflow-hidden border-r border-border p-14 min-[900px]:flex">
                <div className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
                    <div className="grid size-8 place-items-center rounded-[9px] bg-primary">
                        <svg
                            className="size-[18px]"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="white"
                            strokeWidth={2.4}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M3 12h4l2-6 4 12 2-6h6" />
                        </svg>
                    </div>
                    ServerPulse
                </div>

                <div>
                    <h2 className="max-w-[480px] text-[40px] font-bold leading-[1.1] tracking-[-0.8px]">
                        Know what your server is{" "}
                        <span className="text-primary">doing</span>, live.
                    </h2>
                    <p className="mt-3.5 max-w-[440px] text-base leading-relaxed text-muted-foreground">
                        Player trends, TPS health, and join funnels for every Minecraft
                        server you run, in one dashboard.
                    </p>
                </div>

                <PlayerChart />

                <p className="text-sm text-muted-foreground">
                    © ServerPulse · All systems operational
                </p>
            </aside>

            <main className="flex items-center justify-center bg-card px-6 py-12">
                <div className="w-full max-w-[360px]">
                    <h1 className="text-[26px] font-bold tracking-tight">Welcome back</h1>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                        Sign in to see your servers.
                    </p>
                    <LoginForm />
                </div>
            </main>
        </div>
    );
}