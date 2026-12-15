import { Platform } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../lib/asyncHandler";
import { HttpError } from "../lib/errors";
import { getSelfProfile, loadSubs } from "../lib/queries";
import { requireAuth } from "../middleware/auth";
import { attemptedKeys, firstSolves, tagStats } from "../services/analytics";
import { getCatalog } from "../services/codeforces";
import { buildCatalogTagCounts, rankWeakTopics, recommendProblems } from "../services/recommender";

export const practiceRouter = Router();
practiceRouter.use(requireAuth);

const querySchema = z.object({
  offset: z.coerce.number().int().min(-400).max(600).default(0),
  topics: z.coerce.number().int().min(1).max(8).default(5),
  perTopic: z.coerce.number().int().min(1).max(10).default(5),
});

practiceRouter.get(
  "/recommendations",
  asyncHandler(async (req, res) => {
    const q = querySchema.parse(req.query);
    const profile = await getSelfProfile(req.userId!, Platform.CODEFORCES);
    if (!profile) throw new HttpError(400, "Link your Codeforces account to get recommendations");

    const subs = await loadSubs(profile.id);
    const catalog = await getCatalog();
    const level = profile.rating ?? 800;
    const stats = tagStats(subs);
    const weak = rankWeakTopics(stats, buildCatalogTagCounts(catalog), level, 12);
    const target = Math.min(3500, Math.max(800, level + q.offset));

    const recommendations = recommendProblems({
      catalog,
      solvedKeys: new Set(firstSolves(subs).keys()),
      attemptedKeys: attemptedKeys(subs),
      topics: weak.slice(0, q.topics).map((w) => ({ tag: w.tag, weakness: w.weakness })),
      targetRating: target,
      perTopic: q.perTopic,
    });
    res.json({ level, targetRating: target, weakTopics: weak, recommendations });
  }),
);
