import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] || fallback;
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}
export const config = {
  port: Number(process.env.PORT || 4000),
  webUrl: process.env.WEB_URL || "http://localhost:3000",
  databaseUrl: required("DATABASE_URL"),
  redisUrl: required("REDIS_URL", "redis://localhost:6379"),
  accessSecret: required("JWT_ACCESS_SECRET", "local-only-access-secret-change-this-123456"),
  refreshSecret: required("JWT_REFRESH_SECRET", "local-only-refresh-secret-change-this-123456"),
  accessTtl: process.env.ACCESS_TOKEN_TTL || "15m",
  refreshDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS || 7),
  geminiKey: process.env.GEMINI_API_KEY || "",
  chatModel: process.env.GEMINI_CHAT_MODEL || "gemini-3.5-flash-lite",
  embeddingModel: process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
  uploadDir: path.resolve(process.env.UPLOAD_DIR || "./uploads"),
  maxFileSize: Number(process.env.MAX_FILE_SIZE_MB || 20) * 1024 * 1024,
  chunkSize: Number(process.env.CHUNK_SIZE || 1200),
  chunkOverlap: Number(process.env.CHUNK_OVERLAP || 180),
  topK: Number(process.env.TOP_K || 6)
};
