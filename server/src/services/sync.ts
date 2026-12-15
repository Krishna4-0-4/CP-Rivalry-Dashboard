import { Platform, Prisma, type Profile } from "@prisma/client";
import { prisma } from "../db";
import { chunk } from "../lib/http";
import * as cf from "./codeforces";
import { fetchCodeChefProfile } from "./codechef";
import { fetchLeetCodeProfile } from "./leetcode";

const inflight = new Map<string, Promise<Profile>>();

export interface SyncOptions {
  /** Re-download the full submission history instead of the latest 1000. */
  full?: boolean;
  /** Skip the sync if the profile was refreshed more recently than this. */
  maxAgeMs?: number;
}

/** Syncs one profile. Concurrent calls for the same profile share a single run. */
export function syncProfile(profile: Profile, opts: SyncOptions = {}): Promise<Profile> {
  if (opts.maxAgeMs && profile.lastSyncedAt && Date.now() - profile.lastSyncedAt.getTime() < opts.maxAgeMs) {
    return Promise.resolve(profile);
  }
  const running = inflight.get(profile.id);
  if (running) return running;

  const run = (async () => {
    switch (profile.platform) {
      case Platform.CODEFORCES:
        return syncCodeforces(profile, !!opts.full);
      case Platform.LEETCODE:
        return syncLeetCode(profile);
      case Platform.CODECHEF:
        return syncCodeChef(profile);
    }
  })().finally(() => inflight.delete(profile.id));

  inflight.set(profile.id, run);
  return run;
}

/** Codeforces handles are case-insensitive; resolve the canonical spelling before storing. */
export async function getOrCreateProfile(platform: Platform, handle: string) {
  const canonical = platform === Platform.CODEFORCES ? (await cf.getUserInfo(handle)).handle : handle;
  const existing = await prisma.profile.findFirst({
    where: { platform, handle: { equals: canonical, mode: "insensitive" } },
  });
  if (existing) return { profile: existing, created: false };
  const profile = await prisma.profile.create({ data: { platform, handle: canonical } });
  return { profile, created: true };
}

async function syncCodeforces(profile: Profile, full: boolean): Promise<Profile> {
  const info = await cf.getUserInfo(profile.handle);
  const history = await cf.getRatingHistory(info.handle);
  const firstSync = full || !profile.lastSyncedAt;
  const submissions = await cf.getSubmissions(info.handle, firstSync ? undefined : 1000);

  if (history.length) {
    await prisma.contestResult.createMany({
      data: history.map((h) => ({
        profileId: profile.id,
        contestId: String(h.contestId),
        contestName: h.contestName,
        rank: h.rank,
        oldRating: h.oldRating,
        newRating: h.newRating,
        ratingChange: h.newRating - h.oldRating,
        occurredAt: new Date(h.ratingUpdateTimeSeconds * 1000),
      })),
      skipDuplicates: true,
    });
  }

  const rows = submissions
    .filter((s) => s.problem.contestId !== undefined && s.verdict && s.verdict !== "TESTING")
    .map((s) => ({
      profileId: profile.id,
      externalId: String(s.id),
      problemKey: `${s.problem.contestId}${s.problem.index}`,
      problemName: s.problem.name,
      problemRating: s.problem.rating ?? null,
      tags: s.problem.tags,
      verdict: s.verdict!,
      language: s.programmingLanguage,
      submittedAt: new Date(s.creationTimeSeconds * 1000),
    }));
  for (const batch of chunk(rows, 1000)) {
    await prisma.submission.createMany({ data: batch, skipDuplicates: true });
  }

  const solvedKeys = await prisma.submission.findMany({
    where: { profileId: profile.id, verdict: "OK" },
    distinct: ["problemKey"],
    select: { problemKey: true },
  });
  const solved = solvedKeys.length;

  const updated = await prisma.profile.update({
    where: { id: profile.id },
    data: {
      avatar: info.titlePhoto ?? info.avatar ?? null,
      rating: info.rating ?? null,
      maxRating: info.maxRating ?? null,
      rankTitle: info.rank ?? null,
      solvedCount: solved,
      lastSyncedAt: new Date(),
    },
  });
  if (info.rating !== undefined) {
    await prisma.ratingSnapshot.create({
      data: {
        profileId: profile.id,
        rating: info.rating,
        maxRating: info.maxRating ?? null,
        rankTitle: info.rank ?? null,
        solvedCount: solved,
      },
    });
  }
  return updated;
}

async function syncLeetCode(profile: Profile): Promise<Profile> {
  const lc = await fetchLeetCodeProfile(profile.handle);

  let previous = 1500; // LeetCode contest ratings start at 1500
  const rows = lc.history.map((h) => {
    const row = {
      profileId: profile.id,
      contestId: h.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      contestName: h.title,
      rank: h.ranking,
      oldRating: previous,
      newRating: h.rating,
      ratingChange: h.rating - previous,
      occurredAt: new Date(h.startTime * 1000),
    };
    previous = h.rating;
    return row;
  });
  if (rows.length) await prisma.contestResult.createMany({ data: rows, skipDuplicates: true });

  const meta = {
    easy: lc.solved.easy,
    medium: lc.solved.medium,
    hard: lc.solved.hard,
    ranking: lc.ranking,
    topPercentage: lc.topPercentage,
    tags: lc.tags.slice(0, 20),
    calendar: lc.calendar,
  } satisfies Record<string, unknown>;

  const updated = await prisma.profile.update({
    where: { id: profile.id },
    data: {
      avatar: lc.avatar,
      rating: lc.rating,
      maxRating: lc.history.length ? Math.max(...lc.history.map((h) => h.rating)) : lc.rating,
      rankTitle: lc.topPercentage !== null ? `Top ${lc.topPercentage}%` : null,
      solvedCount: lc.solved.all,
      meta: meta as unknown as Prisma.InputJsonValue,
      lastSyncedAt: new Date(),
    },
  });
  if (lc.rating !== null) {
    await prisma.ratingSnapshot.create({
      data: { profileId: profile.id, rating: lc.rating, maxRating: updated.maxRating, rankTitle: updated.rankTitle, solvedCount: lc.solved.all },
    });
  }
  return updated;
}

async function syncCodeChef(profile: Profile): Promise<Profile> {
  const cc = await fetchCodeChefProfile(profile.handle);

  let previous = 0;
  const rows = cc.history.map((h) => {
    const row = {
      profileId: profile.id,
      contestId: h.code,
      contestName: h.name,
      rank: h.rank,
      oldRating: previous || h.rating,
      newRating: h.rating,
      ratingChange: previous ? h.rating - previous : 0,
      occurredAt: h.date,
    };
    previous = h.rating;
    return row;
  });
  if (rows.length) await prisma.contestResult.createMany({ data: rows, skipDuplicates: true });

  const updated = await prisma.profile.update({
    where: { id: profile.id },
    data: {
      rating: cc.rating,
      maxRating: cc.maxRating,
      rankTitle: cc.stars,
      solvedCount: cc.solved,
      lastSyncedAt: new Date(),
    },
  });
  if (cc.rating !== null) {
    await prisma.ratingSnapshot.create({
      data: { profileId: profile.id, rating: cc.rating, maxRating: cc.maxRating, rankTitle: cc.stars, solvedCount: cc.solved },
    });
  }
  return updated;
}
