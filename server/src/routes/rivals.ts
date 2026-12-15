import { Platform } from "@prisma/client";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../db";
import { asyncHandler } from "../lib/asyncHandler";
import { HttpError } from "../lib/errors";
import { getSelfProfile, loadContests, loadSubs, summarize } from "../lib/queries";
import { requireAuth } from "../middleware/auth";
import { compareProfiles } from "../services/rivalry";
import { getOrCreateProfile, syncProfile } from "../services/sync";

export const rivalsRouter = Router();
rivalsRouter.use(requireAuth);

const MAX_RIVALS = 10;
const syncLimiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false });
const addSchema = z.object({ handle: z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_.\-]+$/, "contains invalid characters") });

async function requireRival(userId: string, profileId: string) {
  const link = await prisma.tracking.findFirst({ where: { userId, profileId, role: "RIVAL" }, include: { profile: true } });
  if (!link) throw new HttpError(404, "Rival not found");
  return link.profile;
}

rivalsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const links = await prisma.tracking.findMany({
      where: { userId: req.userId!, role: "RIVAL" },
      include: { profile: true },
      orderBy: { createdAt: "asc" },
    });
    res.json({ rivals: links.map((l) => summarize(l.profile)) });
  }),
);

rivalsRouter.post(
  "/",
  syncLimiter,
  asyncHandler(async (req, res) => {
    const { handle } = addSchema.parse(req.body);
    const userId = req.userId!;

    const count = await prisma.tracking.count({ where: { userId, role: "RIVAL" } });
    if (count >= MAX_RIVALS) throw new HttpError(400, `You can track up to ${MAX_RIVALS} rivals. Remove one first.`);

    const { profile, created } = await getOrCreateProfile(Platform.CODEFORCES, handle);
    const mine = await getSelfProfile(userId, Platform.CODEFORCES);
    if (mine && mine.id === profile.id) throw new HttpError(400, "That's your own handle. Pick someone else to challenge.");
    if (await prisma.tracking.findUnique({ where: { userId_profileId: { userId, profileId: profile.id } } })) {
      throw new HttpError(409, "You're already tracking this handle");
    }

    let synced;
    try {
      synced = await syncProfile(profile, { maxAgeMs: 10 * 60_000 });
    } catch (err) {
      if (created) await prisma.profile.delete({ where: { id: profile.id } }).catch(() => undefined);
      throw err;
    }
    await prisma.tracking.create({ data: { userId, profileId: synced.id, role: "RIVAL" } });
    res.status(201).json({ rival: summarize(synced) });
  }),
);

rivalsRouter.delete(
  "/:profileId",
  asyncHandler(async (req, res) => {
    await prisma.tracking.deleteMany({ where: { userId: req.userId!, profileId: req.params.profileId, role: "RIVAL" } });
    res.status(204).end();
  }),
);

rivalsRouter.post(
  "/:profileId/sync",
  syncLimiter,
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const rival = await requireRival(userId, req.params.profileId);
    const mine = await getSelfProfile(userId, Platform.CODEFORCES);
    const targets = [rival, ...(mine ? [mine] : [])];
    const synced = await Promise.all(targets.map((p) => syncProfile(p, { maxAgeMs: 60_000 })));
    res.json({ rival: summarize(synced[0]) });
  }),
);

rivalsRouter.get(
  "/:profileId/compare",
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const rival = await requireRival(userId, req.params.profileId);
    const mine = await getSelfProfile(userId, Platform.CODEFORCES);
    if (!mine) throw new HttpError(400, "Link your Codeforces account to start a rivalry");

    const [myContests, myRows, rivalContests, rivalRows] = await Promise.all([
      loadContests(mine.id),
      loadSubs(mine.id),
      loadContests(rival.id),
      loadSubs(rival.id),
    ]);
    const result = compareProfiles(
      { handle: mine.handle, rating: mine.rating, maxRating: mine.maxRating, contests: myContests, subs: myRows },
      { handle: rival.handle, rating: rival.rating, maxRating: rival.maxRating, contests: rivalContests, subs: rivalRows },
    );
    res.json({ me: summarize(mine), rival: summarize(rival), ...result });
  }),
);
