import crypto from "crypto";
import jwt from "jsonwebtoken";
import { prisma } from "../db";
import { config } from "../config";

export function createAccessToken(user: { id: string; email: string }) {
  return jwt.sign({ email: user.email }, config.accessSecret, { subject: user.id, expiresIn: config.accessTtl as jwt.SignOptions["expiresIn"] });
}
export async function createRefreshToken(userId: string) {
  const raw = crypto.randomBytes(48).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
  const expiresAt = new Date(Date.now() + config.refreshDays * 86400000);
  await prisma.refreshToken.create({ data: { userId, tokenHash, expiresAt } });
  return raw;
}
export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
