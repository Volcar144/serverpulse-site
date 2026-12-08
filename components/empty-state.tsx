import type { ReactNode } from "react";

/**
 * EmptyState: a placeholder for "nothing here yet" views (empty lists, no search
 * results, errors, first-run screens). Styled with Tailwind; no hooks, so it
 * works in both server and client components.
 *
 * @example
 * if (servers.length === 0) {
 *   return (
 *     <EmptyState
 *       title="No servers yet"
 *       description="Add your first server to start monitoring it."
 *       action={<button onClick={openCreateDialog}>Add server</button>}
 *     />
 *   );
 * }
 */

export interface EmptyStateProps {
    /** Short headline, e.g. "No servers yet". */
    title: string;
    /** One or two sentences on why it's empty or what to do next. */
    description?: ReactNode;
    /** Usually a button or link. */
    action?: ReactNode;
    /** Replace the default icon. Pass `null` to hide it. */
    icon?: ReactNode;
    /** "sm" fits inside cards and tables, "md" is for whole pages. */
    size?: "sm" | "md";
    /** Draw a dashed border around it. */
    bordered?: boolean;
    className?: string;
}

const DefaultIcon = () => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-full w-full"
    >
        <path d="M22 12h-6l-2 3h-4l-2-3H2" />
        <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
);

export function EmptyState({
                               title,
                               description,
                               action,
                               icon,
                               size = "md",
                               bordered = false,
                               className = "",
                           }: EmptyStateProps) {
    const small = size === "sm";

    return (
        <div
            role="status"
            className={[
                "flex flex-col items-center justify-center text-center",
                small ? "gap-2 px-4 py-8" : "gap-3 px-6 py-16",
                bordered ? "rounded-lg border border-dashed border-border" : "",
                className,
            ]
                .filter(Boolean)
                .join(" ")}
        >
            {icon !== null && (
                <div
                    className={[
                        "text-muted-foreground",
                        small ? "h-8 w-8" : "h-12 w-12",
                    ].join(" ")}
                >
                    {icon ?? <DefaultIcon />}
                </div>
            )}

            <h3
                className={[
                    "font-medium text-foreground",
                    small ? "text-sm" : "text-base",
                ].join(" ")}
            >
                {title}
            </h3>

            {description && (
                <p
                    className={[
                        "max-w-sm text-muted-foreground",
                        small ? "text-xs" : "text-sm",
                    ].join(" ")}
                >
                    {description}
                </p>
            )}

            {action && <div className={small ? "mt-1" : "mt-2"}>{action}</div>}
        </div>
    );
}