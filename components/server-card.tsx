
"use client";

import Image from "next/image";
import { Server } from "lucide-react";
import { useState } from "react";

type ServerCardProps = {
    srcUrl?: string;
    name: string;
    dimension?: number;
    selected?: boolean;
    onClick?: () => void;
};

export function ServerCard({
                               srcUrl,
                               name,
                               dimension = 40,
                               selected = false,
                               onClick,
                           }: ServerCardProps) {
    const [imageError, setImageError] = useState(false);

    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={selected}
            className={`
                group flex w-full items-center gap-3
                rounded-xl border p-3 text-left
                transition-all duration-200
                focus-visible:outline-none
                focus-visible:ring-2 focus-visible:ring-primary
                ${
                selected
                    ? "border-primary/40 bg-primary/5"
                    : "border-transparent bg-transparent hover:border-border hover:bg-muted/50"
            }
            `}
        >
            {/* Server Icon */}
            <div
                className="
                    relative flex shrink-0 items-center
                    justify-center overflow-hidden
                    rounded-lg border border-border/60
                    bg-muted/70
                "
                style={{
                    width: dimension + 12,
                    height: dimension + 12,
                }}
            >
                {srcUrl && !imageError ? (
                    <Image
                        src={srcUrl}
                        alt={`${name} icon`}
                        width={dimension}
                        height={dimension}
                        onError={() => setImageError(true)}
                        className="rounded-md object-cover"
                    />
                ) : (
                    <Server
                        size={dimension * 0.65}
                        strokeWidth={1.6}
                        className="text-muted-foreground transition-colors group-hover:text-primary"
                    />
                )}
            </div>

            {/* Workspace Details */}
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">
                    {name}
                </p>

                <p className="text-xs text-muted-foreground">
                    Server
                </p>
            </div>

            {/* Selection Indicator */}
            {selected && (
                <div className="h-2 w-2 shrink-0 rounded-full bg-primary" />
            )}
        </button>
    );
}
