import { Platform } from "@prisma/client";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../db";
import { asyncHandler } from "../lib/asyncHandler";
import { HttpError } from "../lib/errors";
import { summarize } from "../lib/queries";
import { requireAuth } from "../middleware/auth";
import { getOrCreateProfile, syncProfile } from "../services/sync";

export const accountsRouter = Router();
accountsRouter.use(requireAuth);

const syncLimiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false });

const platformParam = z
  .enum(["codeforces", "leetcode", "codechef"])
  .transform((p) => p.toUpperCase() as Platform);
const handleSchema = z.object({ handle: z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_.\-]+$/, "contains invalid characters") });

accountsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const links = await prisma.tracking.findMany({ where: { userId: req.userId!, role: "SELF" }, include: { profile: true } });
    res.json({ accounts: links.map((l) => summarize(l.profile)) });
  }),
);

accountsRouter.put(
  "/:platform",
  syncLimiter,
  asyncHandler(async (req, res) => {
    const platform = platformParam.parse(req.params.platform);
    const { handle } = handleSchema.parse(req.body);
    const userId = req.userId!;

    const { profile, created } = await getOrCreateProfile(platform, handle);
    let synced;
    try {
      synced = await syncProfile(profile, { maxAgeMs: 60_000 });
    } catch (err) {
      if (created) await prisma.profile.delete({ where: { id: profile.id } }).catch(() => undefined);
      throw err;
    }

    // A user has at most one own account per platform: swap any previous link.
    await prisma.tracking.deleteMany({ where: { userId, role: "SELF", profile: { platform } } });
    await prisma.tracking.upsert({
      where: { userId_profileId: { userId, profileId: synced.id } },
      create: { userId, profileId: synced.id, role: "SELF" },
      update: { role: "SELF" },
    });
    res.json({ account: summarize(synced) });
  }),
);

accountsRouter.delete(
  "/:platform",
  asyncHandler(async (req, res) => {
    const platform = platformParam.parse(req.params.platform);
    await prisma.tracking.deleteMany({ where: { userId: req.userId!, role: "SELF", profile: { platform } } });
    res.status(204).end();
  }),
);

/** Refreshes every account the user has linked. */
accountsRouter.post(
  "/sync",
  syncLimiter,
  asyncHandler(async (req, res) => {
    const links = await prisma.tracking.findMany({ where: { userId: req.userId!, role: "SELF" }, include: { profile: true } });
    if (!links.length) throw new HttpError(400, "Link at least one account first");
    const results = await Promise.allSettled(links.map((l) => syncProfile(l.profile, { maxAgeMs: 60_000 })));
    res.json({
      results: results.map((r, i) => ({
        platform: links[i].profile.platform.toLowerCase(),
        ok: r.status === "fulfilled",
        error: r.status === "rejected" ? (r.reason instanceof Error ? r.reason.message : "Sync failed") : null,
      })),
    });
  }),
);
