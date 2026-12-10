import "dotenv/config";
import { Worker } from "bullmq";
import { config } from "./config";
import { processDocumentVersion } from "./services/ingestion";

const worker = new Worker("document-ingestion", async job => {
  return processDocumentVersion(job.data.versionId as string);
}, { connection: { url: config.redisUrl }, concurrency: 2 });

worker.on("completed", job => console.log(`Ingestion complete: ${job.id}`));
worker.on("failed", (job, err) => console.error(`Ingestion failed: ${job?.id}`, err.message));
console.log("VerityDocs ingestion worker started");
