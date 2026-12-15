import type { HeatCell } from "../types";

const SIZE = 11;
const GAP = 3;
const OPACITY = [0.55, 0.3, 0.5, 0.75, 1];

export function Heatmap({ cells, color = "#6cb2ff", unit = "submissions" }: { cells: HeatCell[]; color?: string; unit?: string }) {
  if (!cells.length) return null;
  const lead = new Date(`${cells[0].date}T00:00:00Z`).getUTCDay();
  const padded: (HeatCell | null)[] = [...Array<null>(lead).fill(null), ...cells];
  const weeks = Math.ceil(padded.length / 7);
  const max = Math.max(1, ...cells.map((c) => c.count));
  const level = (n: number) => (n === 0 ? 0 : n <= max * 0.25 ? 1 : n <= max * 0.5 ? 2 : n <= max * 0.75 ? 3 : 4);

  return (
    <div className="overflow-x-auto pb-1">
      <svg width={weeks * (SIZE + GAP)} height={7 * (SIZE + GAP)} role="img" aria-label={`Daily ${unit} over the last year`}>
        {padded.map((c, i) =>
          c ? (
            <rect
              key={c.date}
              x={Math.floor(i / 7) * (SIZE + GAP)}
              y={(i % 7) * (SIZE + GAP)}
              width={SIZE}
              height={SIZE}
              rx={3}
              fill={level(c.count) === 0 ? "#2f3763" : color}
              fillOpacity={OPACITY[level(c.count)]}
            >
              <title>{`${c.count} ${unit} on ${c.date}`}</title>
            </rect>
          ) : null,
        )}
      </svg>
    </div>
  );
}
