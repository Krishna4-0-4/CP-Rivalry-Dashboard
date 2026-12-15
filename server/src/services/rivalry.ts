import { firstSolves, problemUrl, type SubLite } from "./analytics";

export interface ContestLite {
  contestId: string;
  contestName: string;
  rank: number;
  ratingChange: number;
  newRating: number;
  occurredAt: Date;
}

export interface CompareInput {
  handle: string;
  rating: number | null;
  maxRating: number | null;
  contests: ContestLite[];
  subs: SubLite[];
}

export type Winner = "me" | "rival" | "tie";

const DAY_MS = 86_400_000;

function decide(a: number | null, b: number | null, lowerIsBetter = false): Winner {
  if (a === null && b === null) return "tie";
  if (a === null) return "rival";
  if (b === null) return "me";
  if (a === b) return "tie";
  return a > b !== lowerIsBetter ? "me" : "rival";
}

/** Rating of each player after every contest in either history, carried forward between their own contests. */
export function overlaySeries(me: ContestLite[], rival: ContestLite[]) {
  const a = [...me].sort((x, y) => x.occurredAt.getTime() - y.occurredAt.getTime());
  const b = [...rival].sort((x, y) => x.occurredAt.getTime() - y.occurredAt.getTime());
  const times = [...new Set([...a, ...b].map((c) => c.occurredAt.getTime()))].sort((x, y) => x - y);
  let i = 0;
  let j = 0;
  let lastMe: number | null = null;
  let lastRival: number | null = null;
  return times.map((t) => {
    while (i < a.length && a[i].occurredAt.getTime() <= t) lastMe = a[i++].newRating;
    while (j < b.length && b[j].occurredAt.getTime() <= t) lastRival = b[j++].newRating;
    return { t, me: lastMe, rival: lastRival };
  });
}

export function compareProfiles(me: CompareInput, rival: CompareInput, now = new Date()) {
  const mySolves = firstSolves(me.subs);
  const rivalSolves = firstSolves(rival.subs);
  const cutoff = now.getTime() - 30 * DAY_MS;
  const recent = (m: typeof mySolves) => [...m.values()].filter((s) => s.solvedAt.getTime() >= cutoff).length;
  const hardest = (m: typeof mySolves) => {
    const r = [...m.values()].map((s) => s.rating).filter((x): x is number => x !== null);
    return r.length ? Math.max(...r) : null;
  };
  const bestRank = (c: ContestLite[]) => (c.length ? Math.min(...c.map((x) => x.rank)) : null);
  const bestJump = (c: ContestLite[]) => (c.length ? Math.max(...c.map((x) => x.ratingChange)) : null);

  const defs: { key: string; label: string; me: number | null; rival: number | null; lowerIsBetter?: boolean }[] = [
    { key: "rating", label: "Current rating", me: me.rating, rival: rival.rating },
    { key: "peak", label: "Peak rating", me: me.maxRating, rival: rival.maxRating },
    { key: "solved", label: "Problems solved", me: mySolves.size, rival: rivalSolves.size },
    { key: "recent", label: "Solved in the last 30 days", me: recent(mySolves), rival: recent(rivalSolves) },
    { key: "hardest", label: "Hardest problem solved", me: hardest(mySolves), rival: hardest(rivalSolves) },
    { key: "contests", label: "Contests played", me: me.contests.length, rival: rival.contests.length },
    { key: "rank", label: "Best contest rank", me: bestRank(me.contests), rival: bestRank(rival.contests), lowerIsBetter: true },
    { key: "jump", label: "Biggest rating jump", me: bestJump(me.contests), rival: bestJump(rival.contests) },
  ];
  const metrics = defs.map((d) => ({
    ...d,
    lowerIsBetter: d.lowerIsBetter ?? false,
    winner: decide(d.me, d.rival, d.lowerIsBetter),
  }));
  const score = {
    me: metrics.filter((m) => m.winner === "me").length,
    rival: metrics.filter((m) => m.winner === "rival").length,
    tie: metrics.filter((m) => m.winner === "tie").length,
  };

  // Head-to-head in contests both entered (lower rank = better)
  const rivalByContest = new Map(rival.contests.map((c) => [c.contestId, c]));
  const duels = me.contests
    .filter((c) => rivalByContest.has(c.contestId))
    .map((c) => {
      const r = rivalByContest.get(c.contestId)!;
      return {
        contestId: c.contestId,
        contestName: c.contestName,
        t: c.occurredAt.getTime(),
        meRank: c.rank,
        rivalRank: r.rank,
        meChange: c.ratingChange,
        rivalChange: r.ratingChange,
        winner: decide(c.rank, r.rank, true),
      };
    })
    .sort((x, y) => y.t - x.t);

  // Problems
  let common = 0;
  for (const k of mySolves.keys()) if (rivalSolves.has(k)) common++;
  const myLevel = me.rating ?? 1200;
  const catchUp = [...rivalSolves.values()]
    .filter((s) => !mySolves.has(s.key) && s.rating !== null)
    .sort((x, y) => Math.abs(x.rating! - (myLevel + 100)) - Math.abs(y.rating! - (myLevel + 100)))
    .slice(0, 12)
    .map((s) => ({ key: s.key, name: s.name, rating: s.rating, tags: s.tags, url: problemUrl(s.key) }));

  // Tags
  const countTags = (m: typeof mySolves) => {
    const out = new Map<string, number>();
    for (const s of m.values()) for (const t of s.tags) out.set(t, (out.get(t) ?? 0) + 1);
    return out;
  };
  const myTags = countTags(mySolves);
  const rivalTags = countTags(rivalSolves);
  const tags = [...new Set([...myTags.keys(), ...rivalTags.keys()])]
    .filter((t) => t !== "*special")
    .map((tag) => ({ tag, me: myTags.get(tag) ?? 0, rival: rivalTags.get(tag) ?? 0 }))
    .sort((x, y) => y.me + y.rival - (x.me + x.rival))
    .slice(0, 12);

  return {
    score,
    metrics,
    contests: {
      common: duels.length,
      meWins: duels.filter((d) => d.winner === "me").length,
      rivalWins: duels.filter((d) => d.winner === "rival").length,
      ties: duels.filter((d) => d.winner === "tie").length,
      rows: duels.slice(0, 12),
    },
    problems: {
      common,
      onlyMe: mySolves.size - common,
      onlyRival: rivalSolves.size - common,
      catchUp,
    },
    tags,
    series: overlaySeries(me.contests, rival.contests),
  };
}
