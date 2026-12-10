import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import fs from "fs";
import { config } from "./config";
import { prisma } from "./db";
import authRoutes from "./routes/auth";
import documentRoutes from "./routes/documents";
import chatRoutes from "./routes/chat";
import { requireAuth } from "./middleware/auth";

fs.mkdirSync(config.uploadDir, { recursive: true });
const app = express();
app.use(helmet());
app.use(cors({ origin: config.webUrl, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("tiny"));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.get("/api/health", async (_req, res) => {
  try { await prisma.$queryRaw`SELECT 1`; res.json({ status: "ok", service: "veritydocs-api" }); }
  catch { res.status(503).json({ status: "unavailable" }); }
});
app.use("/api/auth", authRoutes);
app.use("/api/documents", requireAuth, documentRoutes);
app.use("/api/chat", requireAuth, chatRoutes);
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("API error:", err?.message || err);
  const isUploadError = err?.name === "MulterError" || err?.message === "Only PDF files are supported";
  const status = isUploadError ? 400 : 500;
  res.status(status).json({ error: status === 400 ? err.message : "An unexpected server error occurred" });
});
const server = app.listen(config.port, () => console.log(`VerityDocs API listening on :${config.port}`));
process.on("SIGTERM", async () => { server.close(); await prisma.$disconnect(); });
