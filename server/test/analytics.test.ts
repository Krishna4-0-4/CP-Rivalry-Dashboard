import { describe, expect, it } from "vitest";
import { computeStreaks, difficultyDistribution, firstSolves, tagStats, type SubLite } from "../src/services/analytics";
import { rankWeakTopics, recommendProblems, type CatalogProblem } from "../src/services/recommender";
import { compareProfiles, overlaySeries } from "../src/services/rivalry";

const sub = (key: string, verdict: string, day: string, tags: string[], rating: number | null = 1200): SubLite => ({
  problemKey: key,
  problemName: `Problem ${key}`,
  problemRating: rating,
  tags,
  verdict,
  submittedAt: new Date(`${day}T10:00:00Z`),
});

describe("analytics", () => {
  const subs = [
    sub("1A", "WRONG_ANSWER", "2025-01-01", ["dp"]),
    sub("1A", "OK", "2025-01-02", ["dp"]),
    sub("2B", "WRONG_ANSWER", "2025-01-03", ["graphs"]),
    sub("3C", "OK", "2025-01-04", ["dp", "math"], 1600),
  ];

  it("takes the earliest accepted submission as the solve", () => {
    const solves = firstSolves(subs);
    expect(solves.size).toBe(2);
    expect(solves.get("1A")!.solvedAt.toISOString()).toContain("2025-01-02");
  });

  it("computes per-tag solve rate over distinct problems", () => {
    const stats = Object.fromEntries(tagStats(subs, new Date("2025-02-01T00:00:00Z")).map((s) => [s.tag, s]));
    expect(stats.dp).toMatchObject({ attempted: 2, solved: 2, solveRate: 1 });
    expect(stats.graphs).toMatchObject({ attempted: 1, solved: 0, solveRate: 0 });
    expect(stats.dp.levelRating).toBe(1400);
  });

  it("buckets difficulty and keeps unrated last", () => {
    const d = difficultyDistribution(firstSolves([...subs, sub("4D", "OK", "2025-01-05", [], null)]).values());
    expect(d.map((x) => x.bucket)).toEqual(["1200", "1600", "Unrated"]);
  });

  it("counts current and longest streaks", () => {
    const active = new Set(["2025-01-01", "2025-01-02", "2025-01-03", "2025-01-10", "2025-01-11"]);
    expect(computeStreaks(active, new Date("2025-01-11T12:00:00Z"))).toEqual({ current: 2, longest: 3, activeDays: 5 });
    // today not over yet: yesterday still keeps the streak alive
    expect(computeStreaks(active, new Date("2025-01-12T08:00:00Z")).current).toBe(2);
    expect(computeStreaks(active, new Date("2025-01-14T08:00:00Z")).current).toBe(0);
  });
});

describe("recommender", () => {
  const catalog: CatalogProblem[] = [];
  for (let i = 0; i < 260; i++) {
    catalog.push({ key: `${1000 + i}A`, contestId: 1000 + i, index: "A", name: `dp ${i}`, rating: 1400 + (i % 5) * 100, tags: ["dp"], solvedCount: i });
    catalog.push({ key: `${2000 + i}A`, contestId: 2000 + i, index: "A", name: `math ${i}`, rating: 1400 + (i % 5) * 100, tags: ["math"], solvedCount: i });
  }
  const counts = new Map([["dp", 260], ["math", 260]]);

  it("ranks an untouched topic as weaker than a mastered one", () => {
    const stats = [{ tag: "math", attempted: 40, solved: 38, solveRate: 0.95, levelRating: 1800, recentSolved: 5 }];
    const ranked = rankWeakTopics(stats, counts, 1700);
    expect(ranked[0].tag).toBe("dp");
    expect(ranked[0].weakness).toBeGreaterThan(ranked[1].weakness);
  });

  it("never recommends solved problems and puts retries first", () => {
    const recs = recommendProblems({
      catalog,
      solvedKeys: new Set(["1259A"]),
      attemptedKeys: new Set(["1010A"]),
      topics: [{ tag: "dp", weakness: 80 }],
      targetRating: 1500,
      perTopic: 5,
    });
    const keys = recs[0].problems.map((p) => p.key);
    expect(keys).not.toContain("1259A");
    expect(recs[0].problems[0].retry).toBe(true);
    expect(recs[0].problems.every((p) => p.rating! >= 1400 && p.rating! <= 1700)).toBe(true);
  });
});

describe("rivalry", () => {
  const contest = (id: string, rank: number, newRating: number, day: string) => ({
    contestId: id, contestName: `Round ${id}`, rank, ratingChange: 20, newRating, occurredAt: new Date(`${day}T00:00:00Z`),
  });

  it("forward-fills rating between contests", () => {
    const series = overlaySeries([contest("1", 10, 1500, "2025-01-01")], [contest("2", 5, 1600, "2025-01-05")]);
    expect(series).toEqual([
      { t: Date.parse("2025-01-01T00:00:00Z"), me: 1500, rival: null },
      { t: Date.parse("2025-01-05T00:00:00Z"), me: 1500, rival: 1600 },
    ]);
  });

  it("scores metrics and head-to-head contests", () => {
    const me = { handle: "me", rating: 1700, maxRating: 1700, contests: [contest("1", 10, 1700, "2025-01-01"), contest("2", 50, 1710, "2025-02-01")], subs: [sub("1A", "OK", "2025-01-02", ["dp"])] };
    const rival = { handle: "rival", rating: 1650, maxRating: 1800, contests: [contest("1", 20, 1650, "2025-01-01"), contest("2", 40, 1800, "2025-02-01")], subs: [sub("1A", "OK", "2025-01-02", ["dp"]), sub("9Z", "OK", "2025-01-03", ["math"], 1700)] };
    const r = compareProfiles(me, rival, new Date("2025-02-10T00:00:00Z"));
    expect(r.metrics.find((m) => m.key === "rating")!.winner).toBe("me");
    expect(r.metrics.find((m) => m.key === "peak")!.winner).toBe("rival");
    expect(r.contests).toMatchObject({ common: 2, meWins: 1, rivalWins: 1 });
    expect(r.problems).toMatchObject({ common: 1, onlyMe: 0, onlyRival: 1 });
    expect(r.problems.catchUp[0].key).toBe("9Z");
  });
});

import { parseCodeChefProfile } from "../src/services/codechef";

describe("codechef parser", () => {
  const html = `
    <div class="rating-header"><div class="rating-number">1615</div><small>(Highest Rating 1640)</small></div>
    <section>Total Problems Solved: 41</section>
    <script>var all_rating = [{"code":"START100","getyear":"2023","getmonth":"3","getday":"1","rating":"1500","rank":"812","name":"Starters 100"},
    {"code":"START110","getyear":"2023","getmonth":"5","getday":"10","rating":"1615","rank":"300","name":"Starters 110"}];</script>`;

  it("reads rating, peak, solved count and history", () => {
    const p = parseCodeChefProfile(html, "someone");
    expect(p).toMatchObject({ rating: 1615, maxRating: 1640, solved: 41 });
    expect(p.history).toHaveLength(2);
    expect(p.history[1]).toMatchObject({ code: "START110", rating: 1615, rank: 300 });
  });

  it("fails loudly when the page has no profile data", () => {
    expect(() => parseCodeChefProfile("<html>blocked</html>", "x")).toThrow(/CodeChef/);
  });
});
