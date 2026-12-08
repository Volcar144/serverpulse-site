// components/player-chart.tsx
const WIDTH = 500;
const HEIGHT = 160;

type Line = {
    id: string;
    points: readonly number[]; // y-values, evenly spaced across WIDTH
    className: string;
    strokeWidth: number;
    delay?: string;
};

const playerPoints: readonly number[] = [120, 108, 116, 84, 92, 60, 70, 40, 52, 30, 38];
const joinPoints: readonly number[] = [140, 136, 128, 130, 118, 112, 104, 108, 96, 100, 92];

const lines: Line[] = [
    { id: "players", points: playerPoints, className: "stroke-primary", strokeWidth: 2.5 },
    { id: "joins", points: joinPoints, className: "stroke-brand-accent opacity-70", strokeWidth: 2, delay: "0.4s" },
];

function toPath(points: readonly number[]): string {
    const step = WIDTH / (points.length - 1);
    return points
        .map((y, i) => `${i === 0 ? "M" : "L"}${i * step},${y}`)
        .join(" ");
}

const areaPath = `${toPath(playerPoints)} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`;

export function PlayerChart() {
    return (
        <div className="max-w-[520px] rounded-2xl border border-border bg-card p-5 shadow-[0_10px_30px_rgba(0,0,0,0.06)]">
        <div className="mb-3.5 flex items-baseline justify-between">
        <div>
            <div className="text-[13px] text-muted-foreground">
            Players online · last 60 min
    </div>
    <div className="text-[26px] font-bold tracking-[-0.5px] tabular-nums">
        248
        </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
    <span className="size-1.5 animate-pulse-ring rounded-full bg-brand" />
        Live
        </span>
        </div>

        <svg
    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    preserveAspectRatio="none"
    className="block h-40 w-full"
    aria-hidden="true"
    >
    <defs>
        <linearGradient id="players-area" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" style={{ stopColor: "var(--primary)", stopOpacity: 0.22 }} />
    <stop offset="100%" style={{ stopColor: "var(--primary)", stopOpacity: 0 }} />
    </linearGradient>
    </defs>

    <path
    d={areaPath}
    fill="url(#players-area)"
    className="animate-fade-in opacity-0"
        />

        {lines.map((line) => (
                <path
                    key={line.id}
            d={toPath(line.points)}
    pathLength={1000}
    className={`line-draw fill-none ${line.className}`}
    style={line.delay ? { animationDelay: line.delay } : undefined}
    strokeWidth={line.strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
        />
))}
    </svg>

    <div className="mt-3 flex gap-4.5 text-xs text-muted-foreground">
    <span className="flex items-center gap-1.5">
    <i className="size-2 rounded-sm bg-primary" /> Players
        </span>
        <span className="flex items-center gap-1.5">
    <i className="size-2 rounded-sm bg-brand-accent" /> Join attempts
    </span>
    </div>
    </div>
);
}