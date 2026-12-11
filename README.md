# ViralLens – Chat With Your Documents

ViralLens is a full-stack, multi-user Retrieval-Augmented Generation (RAG) web application that enables users to upload private PDF documents, index their contents page-by-page into MongoDB Atlas Vector Search, and ask natural-language questions answered strictly from their documents with verifiable page-level citations and live PDF preview.

---

## 1. Project Overview

Many document-chat prototypes pass raw text to an LLM without user isolation, version safety, or grounded citations. ViralLens is architected as a production-minded system with strict per-user data boundaries, atomic document versioning, table-preserving PDF extraction, prompt-injection hardening, and grounded source citations.

---

## 2. Features

- **Secure Multi-User Authentication**: Registration, login, JWT authentication (`httpOnly` cookies + `Bearer` token support), `bcryptjs` password hashing, and rate limiting.
- **PDF Upload & Validation**: Drag-and-drop and file-picker upload with MIME type, extension, `%PDF-` magic-byte verification, file size enforcement, SHA-256 deduplication, and sanitized storage keys.
- **Page-Preserving & Table-Aware PDF Processing**: Extracts text page-by-page using `pdfjs-dist`, reconstructs multi-column tables into Markdown tables, detects empty/corrupted/encrypted/scanned PDFs, and splits pages into configurable overlapping chunks.
- **Semantic Vector Search & Grounded RAG**: Generates document and query embeddings via Google Gemini (`gemini-embedding-001`), queries MongoDB Atlas `$vectorSearch` pre-filtered by `userId` and `isActive: true`, enforces relevance thresholds, and answers strictly using retrieved context with `[Document Name, Page X]` citations.
- **Interactive Citation & PDF Preview**: Clicking any citation opens the exact retrieved excerpt, similarity score, and an embedded PDF preview jumped directly to `#page=N`.
- **Atomic Document Version Management**: Uploads newer versions in a staging state (`isActive: false`) and atomically swaps active pointers only after full embedding success—never exposing partial chunks or destroying working versions if a replacement fails.
- **Complete Document Deletion**: Removes stored PDFs, database records, extracted chunks, and vector embeddings cleanly.
- **OpenAPI / Swagger Documentation**: Interactive API docs served at `/api/docs`.

---

## 3. Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Axios, Lucide React
- **Backend**: Node.js, Express.js, TypeScript, Zod, Multer v2, Helmet, CORS, Express Rate Limit, Swagger UI Express
- **Authentication**: JWT (`jsonwebtoken`), `bcryptjs`, `httpOnly` session cookies
- **Database**: MongoDB Atlas, Mongoose 8, MongoDB Atlas Vector Search (`$vectorSearch`)
- **AI & Embeddings**: Google GenAI SDK (`@google/genai`), `gemini-embedding-001` (embeddings), `gemini-2.5-flash` (LLM)
- **PDF Processing**: `pdfjs-dist` (page-by-page text & geometric coordinate extraction)
- **Testing**: Vitest, Supertest, `mongodb-memory-server`, `pdfkit`

---

## 4. Architecture

```text
+--------------------+         HTTPS / Cookies + JWT         +---------------------------+
|  Next.js Frontend  | ------------------------------------> |   Express REST API        |
|  (App Router UI)   |                                       |   (Auth, Docs, Chat)      |
+--------------------+                                       +-------------+-------------+
                                                                           |
                          +------------------------------------------------+-----------------------------------+
                          |                                                |                                   |
                          v                                                v                                   v
            +---------------------------+                  +-------------------------------+     +---------------------------+
            |   Local/Volume Storage    |                  |     MongoDB Atlas Cluster     |     |   Google Gemini API       |
            |   (UUID-named PDFs)       |                  |  Users / Docs / Chunks / Chat |     |  Embeddings + LLM Chat    |
            +---------------------------+                  |  + Atlas $vectorSearch Index  |     +---------------------------+
                                                           +-------------------------------+
```

---

## 5. Project Structure

```text
virallens/
  backend/
    src/
      __tests__/         # Vitest + Supertest integration tests
      config/            # Zod env validation & MongoDB connection
      controllers/       # HTTP request/response handlers
      docs/              # OpenAPI 3.0 specification
      middleware/        # Auth, validation, upload, rate-limit, error handler
      models/            # Mongoose schemas (User, Document, DocumentChunk, Chat)
      routes/            # Express route definitions
      scripts/           # Atlas Vector Search index setup script
      services/          # PDF extraction, chunking, AI, vector search, RAG, docs, chat
      utils/             # AppError, asyncHandler, redacting logger, file security
      validators/        # Zod request schemas
      app.ts
      server.ts
    .env.example
    package.json
    tsconfig.json
    vitest.config.ts
  frontend/
    src/
      app/               # Landing, login, register, dashboard, chat pages
      components/        # Sidebar, logo, upload zone, PDF preview modal, toast
      hooks/             # Auth React context & hook
      services/          # Typed Axios API clients
      types/             # Shared frontend TypeScript interfaces
    .env.example
    next.config.ts
    package.json
    tsconfig.json
  AGENTS.md
  README.md
  package.json           # Root monorepo scripts (one-command dev/build/test)
```

---

## 6. Prerequisites

- **Node.js**: v20+ (tested on Node v24.22.1) and **npm** v10+
- **MongoDB Atlas** cluster (M0 free tier or higher) with Vector Search enabled
- **Google Gemini API key** from Google AI Studio (`https://aistudio.google.com/`)

---

## 7. Installation Instructions

From the repository root:

```bash
npm run install:all
```

Or install each workspace individually:

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

---

## 8. Environment Configuration

Copy the example environment files before running the app:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

### Backend Variables (`backend/.env`)

| Variable | Description | Example / Default |
| --- | --- | --- |
| `NODE_ENV` | Runtime mode (`development`, `test`, `production`) | `development` |
| `PORT` | Express HTTP port | `5000` |
| `MONGODB_URI` | MongoDB Atlas connection string | `mongodb+srv://...` |
| `JWT_SECRET` | Secret key for signing JWTs (min 16 chars, 32+ recommended) | random 64-char hex |
| `JWT_EXPIRES_IN` | JWT expiration duration | `7d` |
| `GEMINI_API_KEY` | Google Gemini API key (required for embeddings and chat) | `AIza...` |
| `EMBEDDING_MODEL` | Gemini embedding model identifier | `gemini-embedding-001` |
| `EMBEDDING_DIMENSIONS` | Embedding vector dimensionality (must match Atlas index) | `768` |
| `LLM_MODEL` | Gemini chat completion model | `gemini-2.5-flash` |
| `VECTOR_INDEX_NAME` | Atlas Vector Search index name | `vector_index` |
| `FRONTEND_URL` | Allowed CORS origin(s), comma-separated | `http://localhost:3000` |
| `UPLOAD_DIR` | Directory where uploaded PDFs are stored | `./uploads` |
| `MAX_FILE_SIZE_MB` | Maximum allowed PDF file size in MB | `20` |
| `CHUNK_SIZE` | Target chunk size in characters | `1000` |
| `CHUNK_OVERLAP` | Character overlap between adjacent chunks on the same page | `200` |
| `MIN_VECTOR_SCORE` | Minimum cosine similarity score (`0`–`1`) to include a chunk | `0.62` |

### Frontend Variables (`frontend/.env.local`)

| Variable | Description | Default |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Base URL of the backend REST API | `http://localhost:5000/api` |

---

## 9. Database Configuration (MongoDB Atlas Vector Search)

1. Create a MongoDB Atlas cluster and copy its connection string into `MONGODB_URI`.
2. Create the Atlas Vector Search index on the `documentchunks` collection. You can create it automatically via:

   ```bash
   npm --prefix backend run setup:vector-index
   ```

   Or manually in **Atlas UI -> Atlas Search -> Create Search Index (JSON Editor)** on collection `documentchunks` with index name `vector_index`:

   ```json
   {
     "fields": [
       {
         "type": "vector",
         "path": "embedding",
         "numDimensions": 768,
         "similarity": "cosine"
       },
       {
         "type": "filter",
         "path": "userId"
       },
       {
         "type": "filter",
         "path": "isActive"
       },
       {
         "type": "filter",
         "path": "documentId"
       }
     ]
   }
   ```

   > **Important:** `numDimensions` must match `EMBEDDING_DIMENSIONS` (`768` by default), and `userId`, `isActive`, and `documentId` MUST be indexed as `filter` fields so Atlas `$vectorSearch` enforces user isolation and version filtering inside the vector query itself.

---

## 10. Running Frontend and Backend

Run **both** frontend and backend with one command from the repository root:

```bash
npm run dev
```

Or run them separately:

```bash
# Terminal 1 - Backend API (http://localhost:5000)
npm --prefix backend run dev

# Terminal 2 - Frontend App (http://localhost:3000)
npm --prefix frontend run dev
```

---

## 11. How the PDF Processing Pipeline Works

1. **Upload & Security Checks**: Multer restricts uploads to `.pdf` files with `application/pdf` MIME type and size limits, storing files under random UUID filenames (`storedName`) inside `UPLOAD_DIR`.
2. **Magic-Byte & Hash Validation**: Reads the file header to confirm the `%PDF-` signature and computes a SHA-256 `contentHash` to reject duplicate uploads.
3. **Page-by-Page & Table Extraction**: Uses `pdfjs-dist` to extract text items with `(x, y)` coordinates per page (`1..N`). Consecutive multi-column rows separated by wide horizontal gaps are formatted as Markdown tables (`| col1 | col2 |`).
4. **Edge-Case Handling**:
   - **Empty / Corrupt / Encrypted PDFs**: Marked `failed` with specific actionable error messages.
   - **Scanned / Image-Only PDFs**: Detected via low extracted character count combined with PDF image operators (`paintImageXObject`). Because built-in OCR is not bundled, ViralLens reports the exact scanned page numbers clearly and marks the document `failed` instead of pretending processing succeeded.
5. **Overlapping Chunking**: Splits each page individually (never blending pages across chunk boundaries so page citations remain exact) into `CHUNK_SIZE` windows with `CHUNK_OVERLAP` overlap, preferring paragraph, newline, and sentence boundaries.
6. **Embeddings**: Sends chunks in batches to Gemini (`taskType: "RETRIEVAL_DOCUMENT"`), persists `DocumentChunk` records, and transitions status to `ready`.

---

## 12. How the RAG Pipeline Works

1. **Query Embedding**: Embeds the user question using `taskType: "RETRIEVAL_QUERY"` and the same `EMBEDDING_DIMENSIONS`.
2. **Pre-Filtered Semantic Retrieval**: Runs `$vectorSearch` on `documentchunks` pre-filtered by `{ userId, isActive: true }` (and `documentId: { $in: ... }` if filtered by the user).
3. **Defense-in-Depth & Thresholding**: Verifies active `ready` document ownership in MongoDB and discards chunks scoring below `MIN_VECTOR_SCORE`.
4. **Insufficient Context Guardrail**: If zero relevant chunks pass the threshold, ViralLens skips the LLM call and responds directly that the information is not available in the uploaded documents.
5. **Grounded Generation & Prompt-Injection Defense**: Context excerpts are sanitized against closing context-delimiter tags, wrapped inside `<document_context>` tags, and passed to Gemini (`temperature: 0.1`) under a strict system instruction treating all document text as untrusted data.
6. **Structured Citations**: Returns the answer alongside `documentId`, `documentName`, `pageNumber`, `chunkIndex`, `excerpt`, `score`, and `version`.

---

## 13. API Documentation

Interactive Swagger UI is available at `http://localhost:5000/api/docs` (OpenAPI JSON at `/api/docs.json`).

### Authentication
- `POST /api/auth/register` – Register user, hash password, set `httpOnly` cookie & return JWT
- `POST /api/auth/login` – Authenticate credentials, set cookie & return JWT
- `POST /api/auth/logout` – Clear auth cookie
- `GET /api/auth/me` – Get current authenticated user profile

### Documents (Protected)
- `POST /api/documents/upload` – Upload PDF (`multipart/form-data`, field `file`)
- `GET /api/documents` – List current active documents for the authenticated user
- `GET /api/documents/:id` – Get single document metadata & status
- `GET /api/documents/:id/file` – Stream stored PDF inline for authorized page preview
- `POST /api/documents/:id/replace` – Atomically upload & swap a newer document version
- `POST /api/documents/:id/retry` – Retry processing on a failed document
- `DELETE /api/documents/:id` – Permanently delete document, PDF file, chunks, and embeddings

### Chat (Protected)
- `POST /api/chat` – Ask a question (`{ question, chatId?, documentIds? }`)
- `GET /api/chat/history` – List saved chat summaries for the user
- `GET /api/chat/:id` – Load full chat conversation with citations
- `DELETE /api/chat/:id` – Delete a chat conversation

---

## 14. Authentication and Privacy Design

- Passwords hashed with `bcryptjs` (`select: false` on schema + stripped in `toJSON`).
- JWTs verified on every private route via `requireAuth`, supporting both `httpOnly` cookies (`SameSite=Lax` in dev, `SameSite=None; Secure` in production) and `Authorization: Bearer <token>`.
- Every document, chunk, PDF file stream, and chat query filters strictly by `req.user.userId`. Requests targeting another user's resource ID return `404` without leaking existence.
- Structured logger automatically redacts `password`, `token`, `authorization`, `cookie`, `apiKey`, and `content` fields.

---

## 15. Document Version Management

ViralLens implements **staging-and-atomic-cutover versioning**:

1. Every document belongs to a `versionGroupId` with monotonically increasing `version` (`1, 2, 3...`) and an `isActive` flag.
2. When `POST /api/documents/:id/replace` is called on `v1`, ViralLens validates the new PDF and creates a staging `Document` (`v2`) with `isActive: false` and `status: "processing"`.
3. While `v2` is extracting and embedding, its chunks are inserted with `isActive: false`. Concurrent searches continue querying `v1` seamlessly without seeing partial `v2` chunks.
4. Once all `v2` embeddings succeed, ViralLens performs an atomic cutover (using a MongoDB transaction on replica sets / Atlas): `v2` and its chunks become `isActive: true`, while `v1` and `v1` chunks become `isActive: false`.
5. **Retention Policy**: Immediately after cutover, superseded `v1` chunks/embeddings and the obsolete `v1` PDF file on disk are purged so old versions can never appear in future retrieval results, while the lightweight `v1` metadata record (`isActive: false`) stays archived for version lineage.
6. **Failure Safety**: If `v2` fails extraction or embedding, partial `v2` chunks and the uploaded file are cleaned up, `v1` remains `isActive: true` and searchable, and `lastReplacementAttempt` records the failure reason for the user.

---

## 16. Deletion Strategy

Deleting a document (`DELETE /api/documents/:id`):
1. Waits briefly if an in-flight background job exists for that document.
2. Immediately sets `isActive: false` across all versions and chunks in `versionGroupId` so vector search stops returning them instantaneously.
3. Deletes all `DocumentChunk` documents (and embeddings) in MongoDB.
4. Safely deletes stored PDF files from `UPLOAD_DIR` after path-containment validation.
5. Deletes the `Document` records from MongoDB.

---

## 17. Testing Instructions

Run the automated backend test suite (Vitest + Supertest + `mongodb-memory-server`):

```bash
npm test
# or
npm --prefix backend test
```

Run TypeScript typechecks and production builds:

```bash
npm run typecheck
npm run build
```

Test coverage includes:
- **Authentication**: Registration, duplicate email rejection, invalid input validation, incorrect password, unauthenticated access rejection, Bearer & cookie auth.
- **Documents**: Multi-page & table PDF extraction, invalid MIME/magic-byte rejection, 0-byte/blank/corrupted PDFs, file size limit enforcement, AI failure & retry recovery, cross-user isolation, atomic version replacement & failed-replacement preservation, full deletion cleanup.
- **RAG & Security**: Atlas `$vectorSearch` filter construction, exact page citations, exclusion of unrelated chunks, out-of-scope refusal, exclusion of outdated versions after replacement, cross-user leakage prevention, prompt-injection sanitization, and post-deletion exclusion.

---

## 18. Design Decisions and Trade-offs

- **`pdfjs-dist` over `pdf-parse`**: `pdfjs-dist` provides exact per-page iteration and `(x, y)` coordinates, enabling reliable page-number citations, geometric column detection for tables, and image-operator checks for scanned PDFs. Trade-off: slightly more extraction code than `pdf-parse`.
- **Local Disk Storage behind Safe Key Abstraction**: Uploaded PDFs live under `UPLOAD_DIR` with UUID filenames and path-traversal checks rather than requiring S3 credentials out of the box. In production multi-instance deployments, swapping `fileSecurity.ts` to S3/GCS is localized to one module.
- **In-Process Background Queue**: Document processing runs asynchronously right after upload via tracked promises rather than requiring Redis + BullMQ, keeping local setup minimal while preserving non-blocking upload UX and status polling.

---

## 19. Features Intentionally Not Implemented and Why

- **Built-in OCR (Tesseract / Cloud Vision)**: Excluded to avoid heavy native binary dependencies and external OCR model downloads; instead, scanned/image-only PDFs are reliably detected and reported with actionable instructions.
- **Streaming SSE Chat Responses**: Kept synchronous JSON responses so retrieved citations, similarity scores, and persisted message IDs are validated and returned atomically alongside the grounded answer.
- **Shared Workspaces / Organization RBAC**: Intentionally omitted because the product scope prioritizes strict single-owner document privacy.

---

## 20. Biggest Risks in the Product

1. **Atlas Vector Index / Dimension Mismatch**: If `EMBEDDING_DIMENSIONS` does not match the Atlas `vector_index` `numDimensions`, `$vectorSearch` fails. Mitigated via `setup:vector-index` script and explicit documentation.
2. **In-Process Processing on Server Restart**: Because processing jobs run in Node memory, restarting the backend mid-embedding leaves a document stuck in `processing`. Production scale-out should move processing to a persistent queue (e.g., BullMQ).
3. **Semantic Retrieval Threshold Sensitivity**: Setting `MIN_VECTOR_SCORE` too high can cause false "not available" responses on paraphrased queries; setting it too low can admit weakly related chunks. Configurable via environment variable.
4. **Prompt Injection Evolution**: Although system instructions and XML context delimiters mitigate direct overrides, no LLM is 100% immune; strict grounding and citation inspection let users verify every claim against the PDF page.

---

## 21. Deployment Instructions

1. **Database**: Provision a MongoDB Atlas cluster, configure IP access / VPC peering, and run `npm --prefix backend run setup:vector-index`.
2. **Backend (Render / Railway / Fly.io / VM)**:
   - Set all variables from `backend/.env.example` (`NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `FRONTEND_URL` pointing to your deployed frontend URL, and persistent volume path for `UPLOAD_DIR`).
   - On Render, set **Root Directory** to `backend` (not the repo root). **Build Command:** `npm install --include=dev && npm run build`. **Start Command:** `npm start`. Do not set Start to `node dist/server.js` from the repo root — that path is empty until the backend TypeScript build runs.
   - Local/VM build & start: `npm --prefix backend run build && npm --prefix backend start`.
3. **Frontend (Vercel / Netlify / Node)**:
   - Set `NEXT_PUBLIC_API_URL` to your deployed backend `/api` URL (e.g., `https://api.yourdomain.com/api`).
   - Build & start: `npm --prefix frontend run build && npm --prefix frontend start`.

