import { config } from "../config";
export function splitIntoChunks(text: string, page: number) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  const chunks: Array<{ content: string; page: number; chunkNo: number }> = [];
  const size = config.chunkSize;
  const overlap = Math.min(config.chunkOverlap, Math.floor(size / 2));
  let start = 0, chunkNo = 0;
  while (start < normalized.length) {
    let end = Math.min(start + size, normalized.length);
    if (end < normalized.length) {
      const boundary = normalized.lastIndexOf(" ", end);
      if (boundary > start + size * 0.65) end = boundary;
    }
    const content = normalized.slice(start, end).trim();
    if (content) chunks.push({ content, page, chunkNo: chunkNo++ });
    if (end >= normalized.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}
