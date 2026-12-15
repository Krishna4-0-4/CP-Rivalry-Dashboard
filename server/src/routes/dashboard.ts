import type { Profile } from "@prisma/client";
import { Router } from "express";
import { prisma } from "../db";
import { asyncHandler } from "../lib/asyncHandler";
import { loadContests, loadSubs } from "../lib/queries";
import { requireAuth } from "../middleware/auth";
import {
  computeStreaks,
  cumulativeSolved,
  dailyCounts,
  difficultyDistribution,
  fillCalendar,
  firstSolves,
  tagStats,
  verdictBreakdown,
} from "../services/analytics";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

async function baseBlock(profile: Profile) {
  const contests = await loadContests(profile.id);
  return {
    handle: profile.handle,
    avatar: profile.avatar,
    rating: profile.rating,
    maxRating: profile.maxRating,
    rankTitle: profile.rankTitle,
    solved: profile.solvedCount ?? 0,
    lastSyncedAt: profile.lastSyncedAt,
    contestsCount: contests.length,
    bestRank: contests.length ? Math.min(...contests.map((c) => c.rank)) : null,
    ratingHistory: contests.map((c) => ({
      t: c.occurredAt.getTime(),
      rating: c.newRating,
      change: c.ratingChange,
      rank: c.rank,
      contest: c.contestName,
    })),
  };
}

async function codeforcesBlock(profile: Profile) {
  const [base, subs, snapshots] = await Promise.all([
    baseBlock(profile),
    loadSubs(profile.id),
    prisma.ratingSnapshot.findMany({ where: { profileId: profile.id }, orderBy: { fetchedAt: "desc" }, take: 8 }),
  ]);
  const solves = firstSolves(subs);
  const cutoff = Date.now() - 30 * 86_400_000;
  const counts = dailyCounts(subs.map((s) => s.submittedAt));
  return {
    ...base,
    submissionsCount: subs.length,
    solved30: [...solves.values()].filter((s) => s.solvedAt.getTime() >= cutoff).length,
    tags: tagStats(subs).slice(0, 14),
    difficulty: difficultyDistribution(solves.values()),
    verdicts: verdictBreakdown(subs).slice(0, 6),
    heatmap: fillCalendar(counts),
    streaks: computeStreaks(new Set(counts.keys())),
    solvedTimeline: cumulativeSolved(solves.values()),
    snapshots: snapshots.map((s) => ({ t: s.fetchedAt.getTime(), rating: s.rating, solved: s.solvedCount })),
  };
}

async function leetcodeBlock(profile: Profile) {
  const base = await baseBlock(profile);
  const meta = (profile.meta ?? {}) as {
    easy?: number;
    medium?: number;
    hard?: number;
    ranking?: number | null;
    topPercentage?: number | null;
    tags?: { tag: string; solved: number }[];
    calendar?: Record<string, number>;
  };
  const counts = new Map(Object.entries(meta.calendar ?? {}));
  return {
    ...base,
    easy: meta.easy ?? 0,
    medium: meta.medium ?? 0,
    hard: meta.hard ?? 0,
    ranking: meta.ranking ?? null,
    topPercentage: meta.topPercentage ?? null,
    tags: (meta.tags ?? []).slice(0, 12),
    heatmap: fillCalendar(counts),
    streaks: computeStreaks(new Set([...counts].filter(([, n]) => n > 0).map(([d]) => d))),
  };
}

dashboardRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const links = await prisma.tracking.findMany({ where: { userId: req.userId!, role: "SELF" }, include: { profile: true } });
    const platforms: Record<string, unknown> = {};
    let totalSolved = 0;

    await Promise.all(
      links.map(async ({ profile }) => {
        totalSolved += profile.solvedCount ?? 0;
        if (profile.platform === "CODEFORCES") platforms.codeforces = await codeforcesBlock(profile);
        else if (profile.platform === "LEETCODE") platforms.leetcode = await leetcodeBlock(profile);
        else platforms.codechef = await baseBlock(profile);
      }),
    );
    res.json({ totalSolved, platforms });
  }),
);
