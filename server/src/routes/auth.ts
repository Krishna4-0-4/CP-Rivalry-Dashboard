import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { asyncHandler } from "../lib/asyncHandler";
import { HttpError } from "../lib/errors";
import { requireAuth, signToken } from "../middleware/auth";

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().trim().email().max(254).transform((s) => s.toLowerCase()),
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,20}$/, "must be 3–20 letters, numbers or underscores"),
  password: z.string().min(8, "must be at least 8 characters").max(72),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(72),
});

const publicUser = (u: { id: string; email: string; username: string }) => ({
  id: u.id,
  email: u.email,
  username: u.username,
});

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const taken = await prisma.user.findFirst({
      where: { OR: [{ email: body.email }, { username: { equals: body.username, mode: "insensitive" } }] },
    });
    if (taken) throw new HttpError(409, "That email or username is already in use");
    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await prisma.user.create({ data: { email: body.email, username: body.username, passwordHash } });
    res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: body.identifier.toLowerCase() }, { username: { equals: body.identifier, mode: "insensitive" } }],
      },
    });
    const ok = user ? await bcrypt.compare(body.password, user.passwordHash) : false;
    if (!user || !ok) throw new HttpError(401, "Wrong email/username or password");
    res.json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.userId! } });
    if (!user) throw new HttpError(401, "Account no longer exists");
    res.json({ user: publicUser(user) });
  }),
);
