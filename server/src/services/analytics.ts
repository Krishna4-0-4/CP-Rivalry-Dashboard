/**
 * Pure analytics helpers (no database access) so they can be unit-tested.
 * All dates are handled in UTC.
 */

export interface SubLite {
  problemKey: string;
  problemName: string;
  problemRating: number | null;
  tags: string[];
  verdict: string;
  submittedAt: Date;
}

export interface SolveInfo {
  key: string;
  name: string;
  rating: number | null;
  tags: string[];
  solvedAt: Date;
}

export interface TagStat {
  tag: string;
  attempted: number;
  solved: number;
  solveRate: number; // solved / attempted, 0..1
  levelRating: number; // mean of the 3 hardest solved ratings, 0 if none
  recentSolved: number; // solved for the first time in the last 90 days
}

const DAY_MS = 86_400_000;

export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export function problemUrl(problemKey: string): string {
  const m = /^(\d+)(.+)$/.exec(problemKey);
  return m ? `https://codeforces.com/problemset/problem/${m[1]}/${m[2]}` : "https://codeforces.com/problemset";
}

/** First accepted submission per problem. */
export function firstSolves(subs: SubLite[]): Map<string, SolveInfo> {
  const map = new Map<string, SolveInfo>();
  for (const s of subs) {
    if (s.verdict !== "OK") continue;
    const cur = map.get(s.problemKey);
    if (!cur || s.submittedAt < cur.solvedAt) {
      map.set(s.problemKey, {
        key: s.problemKey,
        name: s.problemName,
        rating: s.problemRating,
        tags: s.tags,
        solvedAt: s.submittedAt,
      });
    }
  }
  return map;
}

export function attemptedKeys(subs: SubLite[]): Set<string> {
  return new Set(subs.map((s) => s.problemKey));
}

export function tagStats(subs: SubLite[], now = new Date()): TagStat[] {
  const solves = firstSolves(subs);
  const attempted = new Map<string, Set<string>>();
  for (const s of subs) {
    for (const tag of s.tags) {
      if (!attempted.has(tag)) attempted.set(tag, new Set());
      attempted.get(tag)!.add(s.problemKey);
    }
  }
  const solvedByTag = new Map<string, SolveInfo[]>();
  for (const info of solves.values()) {
    for (const tag of info.tags) {
      if (!solvedByTag.has(tag)) solvedByTag.set(tag, []);
      solvedByTag.get(tag)!.push(info);
    }
  }
  const cutoff = now.getTime() - 90 * DAY_MS;
  const out: TagStat[] = [];
  for (const [tag, keys] of attempted) {
    const solved = solvedByTag.get(tag) ?? [];
    const ratings = solved
      .map((s) => s.rating)
      .filter((r): r is number => r !== null)
      .sort((a, b) => b - a)
      .slice(0, 3);
    out.push({
      tag,
      attempted: keys.size,
      solved: solved.length,
      solveRate: keys.size ? solved.length / keys.size : 0,
      levelRating: ratings.length ? Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length) : 0,
      recentSolved: solved.filter((s) => s.solvedAt.getTime() >= cutoff).length,
    });
  }
  return out.sort((a, b) => b.solved - a.solved);
}

export function difficultyDistribution(solves: Iterable<SolveInfo>): { bucket: string; count: number }[] {
  const counts = new Map<number, number>();
  let unrated = 0;
  for (const s of solves) {
    if (s.rating === null) unrated++;
    else counts.set(s.rating, (counts.get(s.rating) ?? 0) + 1);
  }
  const rows = [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([r, count]) => ({ bucket: String(r), count }));
  if (unrated) rows.push({ bucket: "Unrated", count: unrated });
  return rows;
}

const VERDICT_LABELS: Record<string, string> = {
  OK: "Accepted",
  WRONG_ANSWER: "Wrong answer",
  TIME_LIMIT_EXCEEDED: "Time limit",
  MEMORY_LIMIT_EXCEEDED: "Memory limit",
  RUNTIME_ERROR: "Runtime error",
  COMPILATION_ERROR: "Compile error",
};

export function verdictBreakdown(subs: SubLite[]): { verdict: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const s of subs) {
    const label = VERDICT_LABELS[s.verdict] ?? "Other";
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].map(([verdict, count]) => ({ verdict, count })).sort((a, b) => b.count - a.count);
}

/** Cumulative solved-problem count, one point per month. */
export function cumulativeSolved(solves: Iterable<SolveInfo>): { t: number; solved: number }[] {
  const perMonth = new Map<number, number>();
  for (const s of solves) {
    const t = Date.UTC(s.solvedAt.getUTCFullYear(), s.solvedAt.getUTCMonth(), 1);
    perMonth.set(t, (perMonth.get(t) ?? 0) + 1);
  }
  let total = 0;
  return [...perMonth.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, n]) => ({ t, solved: (total += n) }));
}

export function dailyCounts(dates: Date[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const d of dates) {
    const k = dayKey(d);
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return map;
}

/** Dense list of the last `days` days ending today (UTC), for heatmaps. */
export function fillCalendar(counts: Map<string, number>, days = 364, end = new Date()) {
  const out: { date: string; count: number }[] = [];
  const endMs = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  for (let i = days - 1; i >= 0; i--) {
    const date = dayKey(new Date(endMs - i * DAY_MS));
    out.push({ date, count: counts.get(date) ?? 0 });
  }
  return out;
}

export function computeStreaks(active: Set<string>, today = new Date()) {
  const sorted = [...active].sort();
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of sorted) {
    const ms = Date.parse(`${k}T00:00:00Z`);
    run = prev !== null && ms - prev === DAY_MS ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = ms;
  }
  let cursor = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  if (!active.has(dayKey(new Date(cursor)))) cursor -= DAY_MS; // today may not be over yet
  let current = 0;
  while (active.has(dayKey(new Date(cursor)))) {
    current++;
    cursor -= DAY_MS;
  }
  return { current, longest, activeDays: active.size };
}
