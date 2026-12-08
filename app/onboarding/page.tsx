"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@serverpulse/shared";
import { useOnboarding } from "@/hooks/use-onboarding";
import { Spinner } from "@astryxdesign/core/Spinner";
import {CreateServerStep} from "@/components/onboarding/create-server-step.tsx";
import {LinkServerStep} from "@/components/onboarding/link-server-step.tsx";

const AFTER_ONBOARDING_PATH = "/app";
const LOGIN_PATH = "/auth/login";

/* ------------------------------------------------------------------ */
/* Embed your step components here                                     */
/*                                                                     */
/* Each step shows whatever you return for its id. You don't need to   */
/* tell the page when a step is finished: it's worked out from your    */
/* data (email verified, a server exists, the agent reported), so as   */
/* soon as your component makes that true the page moves on by itself. */
/* ------------------------------------------------------------------ */

const STEP_CONTENT: Record<string, (props: { onComplete: () => void; onBack: () => void; hasPrevious: boolean }) => ReactNode> = {
    "verify-email": (props) => <Placeholder name="<VerifyEmailStep />" hint="Resend button, 'I've verified' refresh." />,
    "create-server": (props) => <CreateServerStep onComplete={props.onComplete} onBack={props.onBack} hasPrevious={props.hasPrevious} />,
    "connect-agent": (props) => <LinkServerStep onComplete={props.onComplete} onBack={props.onBack} hasPrevious={props.hasPrevious}/>
};

function Placeholder({ name, hint }: { name: string; hint?: string }) {
    return (
        <div className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-10 text-center">
            <p className="font-mono text-sm text-foreground">{name}</p>
            {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function OnboardingPage() {
    const router = useRouter();
    const { isLoading, isAuthenticated } = useAuth();
    const onboarding = useOnboarding();

    // The step the user chose to look at; null = whichever is current.
    const [picked, setPicked] = useState<string | null>(null);

    // Did this visit start unfinished? If so, finishing shows a "you're all set" screen
    // instead of redirecting straight away. Returning users who are already done skip it.
    const sawIncomplete = useRef(false);
    if (onboarding.ready && !onboarding.complete) sawIncomplete.current = true;

    const signedOut = !isLoading && !isAuthenticated;
    const alreadyDone = onboarding.ready && onboarding.complete && !sawIncomplete.current;

    useEffect(() => {
        if (signedOut) router.replace(LOGIN_PATH);
        else if (alreadyDone) router.replace(AFTER_ONBOARDING_PATH);
    }, [signedOut, alreadyDone, router]);

    // When a step finishes the page moves on to the next one.
    useEffect(() => setPicked(null), [onboarding.current]);

    if (isLoading || signedOut || !onboarding.ready || alreadyDone) {
        return (
            <div className="flex w-full min-h-screen items-center justify-center">
                <Spinner />
            </div>
        );
    }

    const pct = onboarding.total > 0 ? Math.round((onboarding.doneCount / onboarding.total) * 100) : 0;
    const goToApp = () => router.push(AFTER_ONBOARDING_PATH);

    return (
        <div className="mx-auto w-full max-w-2xl space-y-8 px-4 py-10">
            {/* Pinned to the very top of the viewport, above any page padding */}
            <div
                role="progressbar"
                aria-label="Setup progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                className="fixed inset-x-0 top-0 z-50 h-1.5 bg-muted"
            >
                <div className="h-full bg-primary transition-all duration-500 ease-out" style={{ width: `${pct}%` }} />
            </div>

            {onboarding.complete ? (
                <AllSet onContinue={goToApp} />
            ) : (
                <Wizard
                    steps={onboarding.steps}
                    current={onboarding.current}
                    picked={picked}
                    onPick={setPicked}
                    doneCount={onboarding.doneCount}
                    total={onboarding.total}
                    onSkip={() => {
                        onboarding.dismiss();
                        goToApp();
                    }}
                />
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Wizard                                                              */
/* ------------------------------------------------------------------ */

interface WizardStep {
    id: string;
    title: string;
    description?: string;
    status: "done" | "current" | "todo";
}

function Wizard({
                    steps,
                    current,
                    picked,
                    onPick,
                    doneCount,
                    total,
                    onSkip,
                }: {
    steps: WizardStep[];
    current: string | null;
    picked: string | null;
    onPick: (id: string | null) => void;
    doneCount: number;
    total: number;
    onSkip: () => void;
}) {
    const activeId = picked ?? current ?? steps[0]?.id;

    const handleComplete = (stepId: string) => {
        // Step completion is derived from facts; this just moves focus forward.
        const idx = steps.findIndex((s) => s.id === stepId);
        const next = steps[idx + 1];
        if (next) onPick(next.id === current ? null : next.id);
        else onSkip();
    };
    const activeIndex = Math.max(0, steps.findIndex((s) => s.id === activeId));
    const active = steps[activeIndex];
    if (!active) return null;

    const previous = steps[activeIndex - 1];
    const next = steps[activeIndex + 1];
    const canContinue = active.status === "done" && !!next && next.status !== "todo";

    return (
        <>
            <header className="space-y-1.5 text-center">
                <p className="text-sm font-medium text-primary">Welcome</p>
                <h1 className="text-3xl font-semibold tracking-tight">Let&apos;s get you set up</h1>
                <p className="text-sm text-muted-foreground">
                    {doneCount} of {total} steps complete
                </p>
            </header>

            <Stepper steps={steps} activeId={active.id} onPick={(id) => onPick(id === current ? null : id)} />

            <section
                aria-labelledby="step-title"
                className="rounded-xl border border-border bg-card text-card-foreground shadow-sm"
            >
                <div className="border-b border-border px-6 py-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Step {activeIndex + 1} of {steps.length}
                    </p>
                    <h2 id="step-title" className="mt-1 text-lg font-semibold">
                        {active.title}
                    </h2>
                    {active.description && <p className="mt-1 text-sm text-muted-foreground">{active.description}</p>}
                </div>

                <div className="px-6 py-6">
                    {active.status === "done" && (
                        <p className="mb-4 flex items-center gap-2 text-sm text-primary">
                            <CheckIcon className="size-4" /> This step is complete.
                        </p>
                    )}
                    {/* key: switching steps remounts, so one step's form state never leaks into another */}
                    <div key={active.id}>
                        {STEP_CONTENT[active.id]?.({ onComplete: () => handleComplete(active.id), onBack: () => previous && onPick(previous.id === current ? null : previous.id), hasPrevious: !!previous }) ?? <Placeholder name={`<${active.id} />`} />}
                    </div>
                </div>

                <footer className="flex items-center justify-between gap-3 border-t border-border px-6 py-4">
                    <div className="flex items-center gap-2">
                        {/* Back button removed per user request */}
                        {next && !STEP_CONTENT[active.id] && (
                            <button
                                type="button"
                                disabled={!canContinue}
                                onClick={() => next && onPick(next.id === current ? null : next.id)}
                                title={canContinue ? undefined : "Finish this step to continue"}
                                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Continue
                            </button>
                        )}
                    </div>
                </footer>
            </section>
        </>
    );
}

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */

function Stepper({
                     steps,
                     activeId,
                     onPick,
                 }: {
    steps: WizardStep[];
    activeId: string;
    onPick: (id: string) => void;
}) {
    return (
        <nav aria-label="Setup steps">
            <ol className="flex items-start">
                {steps.map((s, i) => {
                    const isActive = s.id === activeId;
                    const reachable = s.status !== "todo";
                    return (
                        <li key={s.id} className="relative flex flex-1 flex-col items-center gap-2 text-center">
                            {/* line to the previous step */}
                            {i > 0 && (
                                <span
                                    aria-hidden="true"
                                    className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${
                                        s.status === "todo" ? "bg-border" : "bg-primary"
                                    }`}
                                />
                            )}
                            <button
                                type="button"
                                disabled={!reachable}
                                onClick={() => onPick(s.id)}
                                aria-current={isActive ? "step" : undefined}
                                aria-label={`${s.title}${s.status === "done" ? " (complete)" : ""}`}
                                className={`relative z-10 flex size-8 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                                    s.status === "done"
                                        ? "bg-primary text-primary-foreground"
                                        : s.status === "current"
                                            ? "border-2 border-primary bg-background text-primary"
                                            : "border border-border bg-muted text-muted-foreground"
                                } ${isActive ? "ring-4 ring-primary/20" : ""} ${reachable ? "cursor-pointer" : "cursor-default"}`}
                            >
                                {s.status === "done" ? <CheckIcon className="size-4" /> : i + 1}
                            </button>
                            <span
                                className={`max-w-28 text-xs leading-tight sm:text-sm ${
                                    isActive ? "font-medium text-foreground" : "text-muted-foreground"
                                }`}
                            >
                                {s.title}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

/* ------------------------------------------------------------------ */
/* Finished                                                            */
/* ------------------------------------------------------------------ */

function AllSet({ onContinue }: { onContinue: () => void }) {
    return (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card px-6 py-14 text-center shadow-sm">
            <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <CheckIcon className="size-7" />
            </span>
            <div className="space-y-1">
                <h1 className="text-2xl font-semibold tracking-tight">You&apos;re all set</h1>
                <p className="text-sm text-muted-foreground">Your server is connected and reporting.</p>
            </div>
            <button
                type="button"
                onClick={onContinue}
                className="mt-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
                Go to your dashboard
            </button>
        </div>
    );
}

function CheckIcon({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={className}
        >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
    );
}