import type { Platform } from "@prisma/client";
import { prisma } from "../db";
import type { SubLite } from "../services/analytics";
import type { ContestLite } from "../services/rivalry";

export const getSelfProfile = async (userId: string, platform: Platform) =>
  (await prisma.tracking.findFirst({ where: { userId, role: "SELF", profile: { platform } }, include: { profile: true } }))
    ?.profile ?? null;

export const loadSubs = (profileId: string): Promise<SubLite[]> =>
  prisma.submission.findMany({
    where: { profileId },
    select: { problemKey: true, problemName: true, problemRating: true, tags: true, verdict: true, submittedAt: true },
  });

export const loadContests = (profileId: string): Promise<ContestLite[]> =>
  prisma.contestResult.findMany({
    where: { profileId },
    orderBy: { occurredAt: "asc" },
    select: { contestId: true, contestName: true, rank: true, ratingChange: true, newRating: true, occurredAt: true },
  });

export const summarize = (p: {
  id: string;
  platform: string;
  handle: string;
  avatar: string | null;
  rating: number | null;
  maxRating: number | null;
  rankTitle: string | null;
  solvedCount: number | null;
  lastSyncedAt: Date | null;
}) => ({
  id: p.id,
  platform: p.platform.toLowerCase(),
  handle: p.handle,
  avatar: p.avatar,
  rating: p.rating,
  maxRating: p.maxRating,
  rankTitle: p.rankTitle,
  solvedCount: p.solvedCount,
  lastSyncedAt: p.lastSyncedAt,
});
