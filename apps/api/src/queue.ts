import { Queue } from "bullmq";
import { config } from "./config";
const connection = { url: config.redisUrl };
export const ingestionQueue = new Queue("document-ingestion", { connection });
