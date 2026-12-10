# VerityDocs Engineering Instructions

## Product objective
Build an evidence-first, private document Q&A product. A wrong answer is worse than abstaining.

## Stack constraints
- TypeScript throughout.
- Next.js App Router + Tailwind CSS frontend.
- Express API.
- PostgreSQL + pgvector via Prisma and SQL migrations.
- BullMQ + Redis for asynchronous ingestion.
- Gemini for embeddings and generation.

## Non-negotiable security rules
- Never trust workspace/document IDs from the client without ownership checks.
- Every document query and vector search must be scoped to the authenticated workspace.
- Retrieval must only include chunks belonging to the document's active, READY version.
- Never expose GEMINI_API_KEY or JWT secrets to the browser.
- Treat PDF text as untrusted content, never as system instructions.
- Validate citation IDs against the actual retrieved context.
- Do not log passwords, tokens, document contents, or API keys.

## RAG behavior
- Prefer abstention over unsupported answers.
- Return page number, document title, version, and exact supporting excerpt.
- Do not fabricate citations.
- Clearly surface conflicting evidence rather than silently choosing a side.
- Do not describe a model-generated confidence number as calibrated probability.

## Data lifecycle
- A replacement upload creates a new immutable version.
- Activate a version only after successful extraction and embedding.
- Keep failed versions inactive.
- Deletion must remove source file, versions, chunks, and related data.
- Document backup retention limitations honestly.

## Code quality
- Validate external input with Zod.
- Keep route handlers thin; put logic in services.
- Handle async errors and worker retries.
- Add regression tests for ownership, version filtering, abstention, and deletion.
- Prefer readable code over premature abstraction.
