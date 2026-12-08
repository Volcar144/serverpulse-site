// app/layout.tsx
import type { Metadata } from "next";
import { Merriweather, Noto_Serif } from "next/font/google";
import { cn } from "@serverpulse/shared";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";
import {TooltipProvider} from "@/components/ui/tooltip.tsx";

const merriweather = Merriweather({
    subsets: ["latin"],
    weight: ["300", "400", "700", "900"],
    variable: "--font-merriweather",
    display: "swap",
});

const notoSerif = Noto_Serif({
    subsets: ["latin"],
    variable: "--font-noto-serif",
    display: "swap",
});

export const metadata: Metadata = {
    title: {
        default: "ServerPulse",
        template: "%s · ServerPulse",
    },
    description: "Live analytics for your Minecraft servers.",
};

export default function RootLayout({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html
            lang="en"
            suppressHydrationWarning
            className={cn(
                "font-serif",
                merriweather.variable,
                notoSerif.variable,
            )}
        >
        <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
        >
            <TooltipProvider>
                {children}
            </TooltipProvider>
        </ThemeProvider>
        </body>
        </html>
    );
}