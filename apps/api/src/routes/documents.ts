import { Router } from "express";
import multer from "multer";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { prisma } from "../db";
import { config } from "../config";
import { ingestionQueue } from "../queue";
import type { AuthRequest } from "../types";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileSize, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== "application/pdf" || !file.originalname.toLowerCase().endsWith(".pdf")) return cb(new Error("Only PDF files are supported"));
    cb(null, true);
  }
});

router.get("/", async (req: AuthRequest, res, next) => {
  try {
    const documents = await prisma.document.findMany({
      where: { workspaceId: req.user!.workspaceId },
      orderBy: { updatedAt: "desc" }
    });

    const documentsWithLatestVersion = await Promise.all(
      documents.map(async (document) => ({
        ...document,
        versions: await prisma.documentVersion.findMany({
          where: { documentId: document.id },
          orderBy: { version: "desc" },
          take: 1
        })
      }))
    );

    res.json({ documents: documentsWithLatestVersion });
  } catch (e) { next(e); }
});

router.post("/", upload.single("file"), async (req: AuthRequest, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: "PDF file is required" });
    if (req.file.size < 8 || req.file.buffer.subarray(0, 5).toString() !== "%PDF-") return res.status(400).json({ error: "File does not appear to be a valid PDF" });
    await fs.mkdir(config.uploadDir, { recursive: true });
    const safeName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    const fileKey = path.join(config.uploadDir, `${crypto.randomUUID()}-${safeName}`);
    await fs.writeFile(fileKey, req.file.buffer, { flag: "wx", mode: 0o600 });

    const existingId = typeof req.body.documentId === "string" ? req.body.documentId : undefined;
    let document = existingId ? await prisma.document.findFirst({ where: { id: existingId, workspaceId: req.user!.workspaceId } }) : null;
    if (existingId && !document) {
      await fs.unlink(fileKey).catch(() => { });
      return res.status(404).json({ error: "Document not found" });
    }
    if (!document) {
      document = await prisma.document.create({
        data: { workspaceId: req.user!.workspaceId, name: safeName, mimeType: "application/pdf", sizeBytes: req.file.size }
      });
    }
    const last = await prisma.documentVersion.findFirst({ where: { documentId: document.id }, orderBy: { version: "desc" } });
    const version = await prisma.documentVersion.create({
      data: { documentId: document.id, version: (last?.version || 0) + 1, fileKey, status: "PROCESSING" }
    });
    await ingestionQueue.add("ingest", { versionId: version.id }, { attempts: 3, backoff: { type: "exponential", delay: 3000 }, removeOnComplete: 100, removeOnFail: 100 });
    res.status(202).json({ documentId: document.id, versionId: version.id, status: "PROCESSING" });
  } catch (e) { next(e); }
});

router.get("/:id", async (req: AuthRequest, res, next) => {
  try {
    const document = await prisma.document.findFirst({
      where: {
        id: String(req.params.id),
        workspaceId: req.user!.workspaceId
      }
    });
    if (!document) return res.status(404).json({ error: "Document not found" });

    const versions = await prisma.documentVersion.findMany({
      where: { documentId: document.id },
      orderBy: { version: "desc" },
      select: {
        id: true,
        version: true,
        status: true,
        error: true,
        createdAt: true,
        activatedAt: true
      }
    });

    res.json({ document: { ...document, versions } });
  } catch (e) { next(e); }
});

router.delete("/:id", async (req: AuthRequest, res, next) => {
  try {
    const document = await prisma.document.findFirst({
      where: {
        id: String(req.params.id),
        workspaceId: req.user!.workspaceId
      }
    });
    if (!document) return res.status(404).json({ error: "Document not found" });
    const versions = await prisma.documentVersion.findMany({
      where: { documentId: document.id },
      select: { fileKey: true }
    });
    const keys = versions.map(version => version.fileKey);
    await prisma.document.delete({ where: { id: document.id } });
    await Promise.all(keys.map(key => fs.unlink(key).catch(() => { })));
    res.json({ success: true, message: "Document and indexed content deleted" });
  } catch (e) { next(e); }
});

export default router;
