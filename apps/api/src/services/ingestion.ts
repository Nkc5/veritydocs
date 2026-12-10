import fs from "fs/promises";
import pdf from "pdf-parse";
import { prisma } from "../db";
import { config } from "../config";
import { embedText } from "./ai";
import { splitIntoChunks } from "./chunking";

export async function processDocumentVersion(versionId: string) {
  const version = await prisma.documentVersion.findUnique({
    where: { id: versionId },
    include: { document: true }
  });
  if (!version) throw new Error("Document version not found");
  try {
    const file = await fs.readFile(version.fileKey);
    // pdf-parse's default renderer concatenates pages. A custom renderer adds
    // a form-feed delimiter so page provenance is retained for citations.
    const parsed = await pdf(file, {
      pagerender: async (pageData: any) => {
        const content = await pageData.getTextContent();
        const text = content.items
          .map((item: any) => (typeof item.str === "string" ? item.str : ""))
          .join(" ");
        return `${text}\\f`;
      }
    });
    const pages = parsed.text.split(/\\f/);
    // Make worker retries idempotent: remove any partial chunks from a prior attempt.
    await prisma.documentChunk.deleteMany({ where: { versionId } });
    const prepared: Array<{ content: string; page: number; chunkNo: number }> = [];
    pages.forEach((pageText, index) => prepared.push(...splitIntoChunks(pageText, index + 1)));
    if (!prepared.length) throw new Error("No extractable text found. Scanned PDFs may require OCR.");
    const created: string[] = [];
    for (const chunk of prepared) {
      const embedding = await embedText(chunk.content);
      const row = await prisma.documentChunk.create({
        data: { versionId, content: chunk.content, page: chunk.page, chunkNo: chunk.chunkNo }
      });
      const vector = `[${embedding.join(",")}]`;
      await prisma.$executeRawUnsafe(
        `UPDATE "DocumentChunk" SET embedding = $1::vector WHERE id = $2`,
        vector, row.id
      );
      created.push(row.id);
    }
    await prisma.$transaction([
      prisma.documentVersion.update({ where: { id: versionId }, data: { status: "READY", activatedAt: new Date(), error: null } }),
      prisma.document.update({ where: { id: version.documentId }, data: { activeVersionId: versionId } })
    ]);
    return { chunks: created.length };
  } catch (error) {
    await prisma.documentVersion.update({
      where: { id: versionId },
      data: { status: "FAILED", error: error instanceof Error ? error.message.slice(0, 500) : "Unknown processing error" }
    });
    throw error;
  }
}
