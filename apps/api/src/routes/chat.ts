import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { embedText, generateGroundedAnswer } from "../services/ai";
import { config } from "../config";
import type { AuthRequest } from "../types";

const router = Router();

router.get("/conversations", async (req: AuthRequest, res, next) => {
  try {
    const conversations = await prisma.conversation.findMany({
      where: { workspaceId: req.user!.workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 30,
      include: { messages: { orderBy: { createdAt: "asc" }, take: 1 } }
    });
    res.json({ conversations });
  } catch (e) { next(e); }
});

router.get("/conversations/:id", async (req: AuthRequest, res, next) => {
  try {
    const conversation = await prisma.conversation.findFirst({
      where: { id: String(req.params.id), workspaceId: req.user!.workspaceId },
      include: { messages: { orderBy: { createdAt: "asc" } } }
    });
    if (!conversation) return res.status(404).json({ error: "Conversation not found" });
    res.json({ conversation });
  } catch (e) { next(e); }
});

router.post("/", async (req: AuthRequest, res, next) => {
  try {
    const parsed = z.object({ question: z.string().min(2).max(4000), conversationId: z.string().optional() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const { question, conversationId } = parsed.data;
    let conversation = conversationId ? await prisma.conversation.findFirst({ where: { id: conversationId, workspaceId: req.user!.workspaceId } }) : null;
    if (conversationId && !conversation) return res.status(404).json({ error: "Conversation not found" });
    if (!conversation) conversation = await prisma.conversation.create({ data: { workspaceId: req.user!.workspaceId, title: question.slice(0, 80) } });

    await prisma.message.create({ data: { conversationId: conversation.id, role: "user", content: question } });

    const vector = await embedText(question);
    const vectorLiteral = `[${vector.join(",")}]`;
    const rows = await prisma.$queryRawUnsafe<Array<{
      id: string; content: string; page: number; documentName: string; versionId: string; distance: number;
    }>>(
      `SELECT c.id, c.content, c.page, d.name AS "documentName", v.id AS "versionId",
              (c.embedding <=> $1::vector) AS distance
       FROM "DocumentChunk" c
       JOIN "DocumentVersion" v ON v.id = c."versionId"
       JOIN "Document" d ON d.id = v."documentId"
       WHERE d."workspaceId" = $2
         AND d."activeVersionId" = v.id
         AND v.status = 'READY'
         AND c.embedding IS NOT NULL
       ORDER BY c.embedding <=> $1::vector
       LIMIT $3`,
      vectorLiteral, req.user!.workspaceId, config.topK
    );

    const relevant = rows.filter(r => r.distance < 0.72);
    const generated = relevant.length ? await generateGroundedAnswer(question, relevant) : {
      status: "INSUFFICIENT_EVIDENCE",
      answer: "I couldn't find sufficient evidence in your active documents to answer this question.",
      citedChunkIds: [] as string[]
    };
    const sources = relevant.filter(r => generated.citedChunkIds.includes(r.id)).map(r => ({
      chunkId: r.id, documentName: r.documentName, versionId: r.versionId, pageNumber: r.page, excerpt: r.content
    }));
    const assistant = await prisma.message.create({
      data: { conversationId: conversation.id, role: "assistant", content: generated.answer, sources: sources as any }
    });
    res.json({
      conversationId: conversation.id,
      message: { id: assistant.id, role: assistant.role, content: assistant.content, evidenceStatus: generated.status, sources, createdAt: assistant.createdAt }
    });
  } catch (e) { next(e); }
});

export default router;
