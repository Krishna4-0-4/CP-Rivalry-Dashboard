import type { TagStat } from "./analytics";

export interface CatalogProblem {
  key: string; // e.g. "1109G"
  contestId: number;
  index: string;
  name: string;
  rating: number | null;
  tags: string[];
  solvedCount: number;
}

export interface WeakTopic extends TagStat {
  weakness: number; // 0..100, higher = weaker
  reasons: string[];
}

export interface Recommendation {
  tag: string;
  weakness: number;
  problems: {
    key: string;
    name: string;
    rating: number | null;
    tags: string[];
    solvedCount: number;
    retry: boolean;
    url: string;
  }[];
}

export const IGNORED_TAGS = new Set(["*special"]);
/** A tag must appear on at least this many catalog problems to be considered a core topic. */
export const MIN_CATALOG_PROBLEMS = 200;

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const round100 = (x: number) => Math.round(x / 100) * 100;

export function buildCatalogTagCounts(catalog: CatalogProblem[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of catalog) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return counts;
}

/**
 * Weakness blends three signals (weights in brackets):
 *  - level gap (0.40): how far the hardest problems solved in this tag sit below your current rating
 *  - failure rate (0.35): share of attempted problems in this tag that you never solved (shrunk towards
 *    50% when there are few attempts so one failed problem doesn't dominate)
 *  - coverage gap (0.25): how few problems you solved compared with the median core topic
 */
export function rankWeakTopics(
  stats: TagStat[],
  catalogCounts: Map<string, number>,
  currentRating: number,
  limit = 8,
): WeakTopic[] {
  const core = [...catalogCounts.entries()].filter(([t, c]) => c >= MIN_CATALOG_PROBLEMS && !IGNORED_TAGS.has(t));
  const byTag = new Map(stats.map((s) => [s.tag, s]));
  const solvedSorted = core.map(([t]) => byTag.get(t)?.solved ?? 0).sort((a, b) => a - b);
  const median = solvedSorted[Math.floor(solvedSorted.length / 2)] ?? 0;

  const ranked = core.map(([tag]) => {
    const s: TagStat =
      byTag.get(tag) ?? { tag, attempted: 0, solved: 0, solveRate: 0, levelRating: 0, recentSolved: 0 };
    const levelGap = clamp(1 - s.levelRating / (currentRating + 100));
    const coverageGap = median > 0 ? clamp(1 - s.solved / median) : s.solved === 0 ? 1 : 0;
    const confidence = s.attempted / (s.attempted + 5);
    const failTerm = confidence * (s.attempted ? 1 - s.solveRate : 1) + (1 - confidence) * 0.5;
    const weakness = Math.round(100 * (0.4 * levelGap + 0.35 * failTerm + 0.25 * coverageGap));

    const reasons: string[] = [];
    if (s.solved === 0) reasons.push("You haven't solved any problems with this tag yet");
    else {
      if (s.levelRating > 0 && levelGap > 0.2)
        reasons.push(`Your hardest solves here sit around ${s.levelRating}, below your ${currentRating} level`);
      if (coverageGap > 0.4) reasons.push(`Only ${s.solved} solved vs a median of ${median} across core topics`);
    }
    if (s.attempted >= 5 && s.solveRate < 0.75) reasons.push(`${Math.round(s.solveRate * 100)}% of attempted problems solved`);
    if (s.solved > 0 && s.recentSolved === 0) reasons.push("Nothing solved in the last 90 days");
    return { ...s, weakness, reasons };
  });

  return ranked.sort((a, b) => b.weakness - a.weakness).slice(0, limit);
}

export interface RecommendOptions {
  catalog: CatalogProblem[];
  solvedKeys: Set<string>;
  attemptedKeys: Set<string>;
  topics: { tag: string; weakness: number }[];
  targetRating: number;
  perTopic?: number;
}

export function recommendProblems(opts: RecommendOptions): Recommendation[] {
  const perTopic = opts.perTopic ?? 5;
  const centre = round100(opts.targetRating);
  const lo = Math.max(800, centre - 100);
  const hi = centre + 200;
  const used = new Set<string>();
  const out: Recommendation[] = [];

  for (const topic of opts.topics) {
    const candidates = opts.catalog
      .filter(
        (p) =>
          p.rating !== null &&
          p.rating >= lo &&
          p.rating <= hi &&
          p.tags.includes(topic.tag) &&
          !opts.solvedKeys.has(p.key) &&
          !used.has(p.key),
      )
      .map((p) => ({ p, retry: opts.attemptedKeys.has(p.key) }))
      // unfinished business first, then the problems most people have solved (cleaner statements, better tests)
      .sort((a, b) => Number(b.retry) - Number(a.retry) || b.p.solvedCount - a.p.solvedCount)
      .slice(0, perTopic);

    for (const { p } of candidates) used.add(p.key);
    out.push({
      tag: topic.tag,
      weakness: topic.weakness,
      problems: candidates.map(({ p, retry }) => ({
        key: p.key,
        name: p.name,
        rating: p.rating,
        tags: p.tags,
        solvedCount: p.solvedCount,
        retry,
        url: `https://codeforces.com/problemset/problem/${p.contestId}/${p.index}`,
      })),
    });
  }
  return out;
}
