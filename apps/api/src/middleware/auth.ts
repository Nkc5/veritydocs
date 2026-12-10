import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../db";
import { config } from "../config";
import type { AuthRequest } from "../types";

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "Authentication required" });
    const token = header.slice(7);
    const payload = jwt.verify(token, config.accessSecret) as { sub: string; email: string };
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, include: { workspace: true } });
    if (!user?.workspace) return res.status(401).json({ error: "Invalid session" });
    req.user = { id: user.id, email: user.email, workspaceId: user.workspace.id };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired access token" });
  }
}
