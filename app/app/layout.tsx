
import type { ReactNode } from "react";

import {
    SidebarProvider,
    SidebarTrigger,
    SidebarInset,
} from "@/components/ui/sidebar";

import { AppSidebar } from "@/components/ui/app-sidebar";
import { ActiveServerProvider } from "@/components/active-server";

interface AppLayoutProps {
    children: ReactNode;
}

export default function AppLayout({
                                      children,
                                  }: Readonly<AppLayoutProps>) {
    return (
        <ActiveServerProvider>
            <SidebarProvider>
                <AppSidebar />

                <SidebarInset className="min-h-svh hero-glow">
                    <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 border-b border-border/50 bg-background/80 px-4 backdrop-blur-xl">
                        <SidebarTrigger />

                        <div className="h-5 w-px bg-border" />

                        <span className="text-sm font-medium text-muted-foreground">
                        Dashboard
                    </span>
                    </header>

                    <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
                        <div className="mx-auto w-full max-w-7xl">
                            {children}
                        </div>
                    </main>
                </SidebarInset>
            </SidebarProvider>
        </ActiveServerProvider>
    );
}
