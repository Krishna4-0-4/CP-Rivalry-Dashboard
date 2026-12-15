import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { config } from "./config";
import { prisma } from "./db";
import { asyncHandler } from "./lib/asyncHandler";
import { errorHandler, notFound } from "./middleware/error";
import { accountsRouter } from "./routes/accounts";
import { authRouter } from "./routes/auth";
import { dashboardRouter } from "./routes/dashboard";
import { practiceRouter } from "./routes/practice";
import { rivalsRouter } from "./routes/rivals";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, credentials: false }));
  app.use(express.json({ limit: "100kb" }));
  app.use(rateLimit({ windowMs: 15 * 60_000, limit: 600, standardHeaders: "draft-7", legacyHeaders: false }));

  // Health check: confirms the process is up and the database answers.
  app.get(
    "/health",
    asyncHandler(async (_req, res) => {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", uptime: Math.round(process.uptime()) });
    }),
  );

  const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false });
  app.use("/api/auth", authLimiter, authRouter);
  app.use("/api/accounts", accountsRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/rivals", rivalsRouter);
  app.use("/api/practice", practiceRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
