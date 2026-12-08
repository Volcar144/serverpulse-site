import type { ReactNode } from "react";
import { ActiveServerProvider } from "@/components/active-server";

export default function OnboardingLayout({
                                             children,
                                         }: {
    children: ReactNode;
}) {
    return (
        <ActiveServerProvider>
            <div className="min-h-svh w-full bg-background">
                {children}
            </div>
        </ActiveServerProvider>
    );
}