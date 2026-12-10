import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../db";
import { createAccessToken, createRefreshToken, hashToken } from "../services/tokens";
import { requireAuth } from "../middleware/auth";
import type { AuthRequest } from "../types";
import { config } from "../config";

const router = Router();
const credentials = z.object({ email: z.string().email().max(254), password: z.string().min(8).max(100) });

router.post("/signup", async (req, res, next) => {
  try {
    const parsed = credentials.extend({ name: z.string().min(2).max(80) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const email = parsed.data.email.toLowerCase();
    if (await prisma.user.findUnique({ where: { email } })) return res.status(409).json({ error: "An account with this email already exists" });
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await prisma.user.create({
      data: {
        email, name: parsed.data.name, passwordHash,
        workspace: { create: { name: `${parsed.data.name}'s workspace` } }
      },
      include: { workspace: true }
    });
    const accessToken = createAccessToken(user);
    const refreshToken = await createRefreshToken(user.id);
    res.status(201).json({ accessToken, refreshToken, user: { id: user.id, email: user.email, name: user.name } });
  } catch (e) { next(e); }
});

router.post("/login", async (req, res, next) => {
  try {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Valid email and password are required" });
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() }, include: { workspace: true } });
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) return res.status(401).json({ error: "Invalid email or password" });
    const accessToken = createAccessToken(user);
    const refreshToken = await createRefreshToken(user.id);
    res.json({ accessToken, refreshToken, user: { id: user.id, email: user.email, name: user.name } });
  } catch (e) { next(e); }
});

router.post("/refresh", async (req, res, next) => {
  try {
    const token = z.string().min(20).safeParse(req.body?.refreshToken);
    if (!token.success) return res.status(400).json({ error: "Refresh token required" });
    const tokenHash = hashToken(token.data);
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) return res.status(401).json({ error: "Refresh token expired or revoked" });
    await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    const accessToken = createAccessToken(stored.user);
    const refreshToken = await createRefreshToken(stored.userId);
    res.json({ accessToken, refreshToken });
  } catch (e) { next(e); }
});

router.post("/logout", async (req, res, next) => {
  try {
    const token = z.string().min(20).safeParse(req.body?.refreshToken);
    if (token.success) await prisma.refreshToken.updateMany({ where: { tokenHash: hashToken(token.data), revokedAt: null }, data: { revokedAt: new Date() } });
    res.json({ success: true });
  } catch (e) { next(e); }
});

router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { id: true, email: true, name: true } });
  res.json({ user });
});

export default router;
