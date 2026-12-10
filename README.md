# VerityDocs — Evidence-first document intelligence

VerityDocs is a full-stack RAG application built for the Virallens "Chat With Your Documents" take-home assignment. It lets users create an account, upload PDFs, ask questions about their own documents, and inspect the page-level evidence behind generated answers.

## Product principles

1. **Evidence before fluency:** answers are generated from retrieved document passages, and the API abstains when retrieval does not provide enough evidence.
2. **Tenant isolation:** every document, chunk, conversation, and retrieval query is scoped to the authenticated user's workspace.
3. **Version correctness:** each upload creates an immutable version. Retrieval only includes chunks from the active, ready version.
4. **Lifecycle clarity:** uploads are processed asynchronously; users can see processing state and delete their documents.
5. **Traceability:** citations contain the document, version, page, and source excerpt.

## Features

- Email/password signup and login with hashed passwords.
- JWT access tokens and rotating refresh-token records.
- Private user workspaces.
- PDF upload with file size/type validation.
- Background ingestion using BullMQ and Redis.
- PDF text extraction with page metadata.
- Overlapping chunking and Gemini embeddings.
- PostgreSQL + pgvector semantic search.
- Evidence-grounded Gemini answers and citation references.
- Active document versions and version history.
- Document deletion, including chunks, source file, and related conversation references.
- Next.js dashboard and chat UI.
- Docker Compose for PostgreSQL, Redis, API, worker, and web.

## Architecture

```mermaid
flowchart LR
  U[Browser / Next.js] -->|JWT REST| API[Express API]
  API --> DB[(PostgreSQL + pgvector)]
  API --> R[(Redis / BullMQ)]
  API --> S[(Private local file volume)]
  R --> W[Ingestion worker]
  W --> S
  W --> PDF[PDF text extraction]
  PDF --> E[Gemini embeddings]
  E --> DB
  API --> RET[Scoped vector retrieval]
  RET --> LLM[Gemini answer generation]
  LLM --> API
```

### Ingestion

1. Authenticated user uploads a PDF.
2. API checks the workspace, extension, MIME type, and size.
3. Original file is saved to private storage and a document version is created.
4. BullMQ worker extracts page text, chunks it with overlap, creates embeddings, and persists chunks.
5. Only after successful processing does the version become active. Failed processing is visible as `FAILED`.

### Chat

1. API validates the JWT and resolves the user's workspace.
2. Only active, ready versions belonging to that workspace are searched.
3. Query embedding is compared with stored vectors using cosine distance.
4. Retrieved passages are sent to Gemini as untrusted evidence.
5. The model returns JSON with an answer and cited chunk IDs.
6. API validates cited IDs against the retrieved set and returns source metadata.
7. If retrieval scores are weak or no passages exist, the API abstains.

## Quick start (local development)

Getting Started

Prerequisites

Node.js 20 or later.

pnpm 9 or later.

Docker Desktop.

Google Gemini API key.

1. Clone the repository

git clone <your-github-repository-url>
cd veritydocs

2. Install dependencies

corepack enable
pnpm install

3. Configure environment variables

Copy the example environment file:

cp .env.example .env

Configure the required environment variables.

Example:

GEMINI_API_KEY=your_gemini_api_key

4. Start the application with Docker

docker compose up --build -d

Docker Compose starts the application services, including:

PostgreSQL.

Redis.

Express API.

Background ingestion worker.

Next.js frontend.

The API container applies Prisma migrations during startup.

5. Access the application

Service

URL

Frontend

http://localhost:3000

API

http://localhost:4000

API health check

http://localhost:4000/api/health

To stop the application:

docker compose down

To stop the application and remove its Docker volumes, use:

docker compose down -v

Warning: Removing volumes also deletes persistent database and Redis data.

## Environment variables

See `.env.example`. Never commit `.env` or API keys. The frontend only receives `NEXT_PUBLIC_API_URL`; the Gemini key remains on the server.

## API overview

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/signup` | Create account and workspace |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/refresh` | Rotate refresh token |
| POST | `/api/auth/logout` | Revoke refresh token |
| GET | `/api/auth/me` | Current user |
| GET | `/api/documents` | List user's documents |
| POST | `/api/documents` | Upload PDF |
| GET | `/api/documents/:id` | Document details and versions |
| DELETE | `/api/documents/:id` | Delete document and related data |
| POST | `/api/chat` | Ask a question |
| GET | `/api/conversations` | List conversations |
| GET | `/api/conversations/:id` | Read conversation |

All document/chat routes require `Authorization: Bearer <accessToken>`.

## Data model

- `User` owns a `Workspace`.
- `Document` belongs to a workspace and points to an active `DocumentVersion`.
- `DocumentVersion` is immutable after ingestion; replacement creates a new version.
- `DocumentChunk` belongs to one version and stores page metadata plus a pgvector embedding.
- `Conversation` and `Message` are workspace-scoped.
- `RefreshToken` stores only a hash of the refresh token.

Vector column and indexes are created through SQL migration because Prisma's schema language does not fully model pgvector operations.

## Security decisions

- Passwords are hashed with bcrypt.
- Access tokens are short-lived; refresh tokens are stored hashed and rotated on refresh.
- Uploaded files are stored outside the public web root.
- Every retrieval query includes workspace ID and active version IDs.
- API checks ownership before document detail, upload-version, and delete operations.
- PDF text is explicitly treated as untrusted data in the LLM prompt.
- Citation IDs are validated against the retrieved context before being returned.

**Production hardening still required:** use managed private object storage with encryption and lifecycle policies; use secure, HttpOnly refresh-token cookies; add rate limiting, email verification, malware scanning, audit logs, CSRF protection where cookie auth is used, and database row-level security. This take-home starter uses bearer tokens and local private storage to keep local setup straightforward.

## PDF and table limitations

This first version extracts text and page numbers using `pdf-parse`. It preserves page-level provenance and can answer questions about tables when their text is represented in the PDF text layer. It does not yet perform OCR on scanned PDFs or guarantee perfect reconstruction of complex multi-column/table layouts. Those cases should be routed through OCR/layout-aware extraction in a production release.

## Evaluation plan

Before submission, test at least:

1. Supported question with a known answer and page citation.
2. Unsupported question returns `INSUFFICIENT_EVIDENCE`.
3. User A cannot retrieve User B's documents.
4. Replaced document is the only active version used in chat.
5. Table question returns the correct row/column values.
6. Prompt-injection text inside a PDF is treated as data, not instructions.
7. Deletion removes source file, chunks, embeddings, and document record.
8. Corrupt or encrypted PDF fails with a useful status.

A useful next step is to add a small gold dataset of question / expected-page pairs and report Recall@K, citation precision, and answer faithfulness. Do not claim these metrics until measured.

## Engineering trade-offs

- **pgvector instead of a separate vector DB:** fewer moving parts and workspace filters remain in SQL.
- **BullMQ:** ingestion does not block the upload request and can be retried.
- **Page-aware chunks:** citations can identify a page, though exact character offsets are not yet tracked.
- **Gemini:** one provider for embeddings and generation keeps the initial integration simple.
- **No OCR in MVP:** prioritize reliable text-based PDFs and clearly surface the limitation.
- **No streaming in MVP:** structured citations and validation are easier to implement consistently before adding token streaming.

## Biggest risks

1. PDF extraction quality for tables, columns, and scanned pages.
2. Retrieval false positives can still produce misleading answers.
3. LLM output may be malformed or cite irrelevant retrieved passages.
4. Local file storage is not appropriate for multi-instance production deployments.
5. Physical erasure from backups requires a separately defined backup-retention policy.
6. Embedding provider/model changes require re-embedding stored chunks.

## AI-assisted development disclosure

This repository includes `CLAUDE.md` as the project-level instruction file. AI tools may accelerate scaffolding, but generated code must be reviewed and tested. Before submitting, document one actual AI-generated mistake you found, the test that exposed it, and the correction. Do not claim a hypothetical mistake as a real incident.

## Submission checklist

- [ ] Replace local secrets and set Gemini API key.
- [ ] Run migrations and verify `/api/health`.
- [ ] Test signup/login with two independent users.
- [ ] Upload a PDF and wait for `READY`.
- [ ] Ask a question and click a citation.
- [ ] Replace a PDF and verify old version is excluded.
- [ ] Delete a PDF and verify retrieval no longer finds it.
- [ ] Add screenshots and a short demo recording.
- [ ] Commit changes in logical increments.
