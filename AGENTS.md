# AGENTS.md – ViralLens AI Development Guide

This document defines the architecture, coding conventions, security invariants, RAG rules, and verified engineering lessons for future AI coding sessions working on ViralLens.

---

## 1. Project Architecture

ViralLens is a TypeScript monorepo with strict separation between frontend and backend:

- `frontend/` – Next.js 15 App Router, React 19, Tailwind CSS v4, Axios (`withCredentials: true` + session Bearer fallback), Lucide icons.
- `backend/` – Express.js REST API (`"type": "module"`, `NodeNext` module resolution), Mongoose 8, MongoDB Atlas Vector Search, Multer v2, Zod validation, `@google/genai`, `pdfjs-dist`, Swagger UI (`/api/docs`).
- Root `package.json` – Coordinates `dev`, `build`, `typecheck`, and `test` across both workspaces.

### Backend Layering
- `routes/` -> wire middleware (`requireAuth`, rate limiters, Zod validators, Multer) to controllers.
- `controllers/` -> extract validated inputs & `req.user.userId`, call services, return consistent `{ success, data }` JSON envelopes.
- `services/` -> pure business logic (`authService`, `documentService`, `pdfService`, `chunkingService`, `aiService`, `vectorSearchService`, `ragService`, `chatService`).
- `models/` -> Mongoose schemas & compound indexes (`User`, `Document`, `DocumentChunk`, `Chat`).
- `utils/` -> shared cross-cutting primitives (`AppError`, `asyncHandler`, `fileSecurity`, redacting `logger`).

---

## 2. Coding Conventions

- Keep `strict: true` TypeScript clean across both workspaces (`npm run typecheck`).
- Relative imports in `backend/src/` MUST use `.js` extensions because `backend` uses `"type": "module"` with `"moduleResolution": "NodeNext"`.
- Never duplicate business logic across controllers or services; share helpers via `utils/` or `services/`.
- All controller async handlers MUST be wrapped in `asyncHandler(...)` so rejections flow into the central `errorHandler`.
- Never swallow errors silently; throw typed `AppError(statusCode, message, code)` instances.

---

## 3. Technology Choices

- **`pdfjs-dist` (v5) over `pdf-parse`**: Chosen for native per-page extraction, `(x, y)` coordinates for Markdown table reconstruction, and operator-list inspection to detect image-only/scanned PDFs.
- **`@google/genai`**: Official Google GenAI SDK using `gemini-embedding-001` (`RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY` asymmetric task types) and `gemini-2.5-flash`.
- **Vitest + Supertest + `mongodb-memory-server`**: Fast, deterministic integration tests without needing external network access.

---

## 4. Important Security Rules

1. **User Isolation Everywhere**: Every DB query on `Document`, `DocumentChunk`, `Chat`, and PDF file streaming MUST scope by `userId`. Return `404` when a resource does not belong to `req.user.userId` (do not leak existence with `403`).
2. **Never Expose Secrets or Hashes**: `User.password` has `select: false` and is stripped in `toJSON`. Never log passwords, JWTs, cookies, API keys, or raw document chunk contents (`utils/logger.ts` enforces redaction).
3. **Upload Hardening**: Validate `.pdf` extension, MIME type, file size limit, AND `%PDF-` magic bytes. Store files using random UUID names (`storedName`) and validate path containment with `resolveSafeStoragePath()`.
4. **Prompt Injection Defense**: Wrap retrieved document text in `<document_context>` delimiters, sanitize any embedded `</document_context>` tags, and preserve `STRICT_RAG_SYSTEM_INSTRUCTION` verbatim.

---

## 5. RAG & Versioning Implementation Rules

- **Do not fake vector search or AI responses in dev/production.** Production/dev retrieval MUST use MongoDB Atlas `$vectorSearch` with `filter: { userId, isActive: true, ... }`.
- **Keep `setAIProviderForTesting` strictly gated to `NODE_ENV === 'test'`.**
- **Preserve exact page numbers**: Chunk each page individually (`chunkExtractedPages`) rather than merging pages before chunking.
- **Respect `MIN_VECTOR_SCORE`**: Never invoke the LLM to guess answers when zero chunks meet the relevance threshold.
- **Atomic Document Replacement**: New versions MUST stage with `isActive: false` (both `Document` and `DocumentChunk`s). Flip `isActive` atomically only after all embeddings succeed, and immediately purge superseded embeddings and stored PDFs so old versions never appear in search results. Failed replacements MUST leave the previous active version intact.

---

## 6. Testing & Verification Commands

```bash
# Typecheck both workspaces
npm run typecheck

# Run all backend integration tests
npm test

# Production build check (backend + frontend)
npm run build
```

---

## 7. Verified AI Implementation Mistakes & Corrections (Development Log)

### Incident 1: `pdfjs-dist` Synthesized Space Items Breaking Table Column Detection
- **What happened**: During PDF table extraction implementation in `backend/src/services/pdfService.ts`, `groupTextItemsIntoLines` computed horizontal column gaps (`item.x - prevRightEdge > 14`) across all items emitted by `page.getTextContent()` where `typeof item.str === 'string'`. When tested against a real multi-column PDF generated with `pdfkit` (`documents.test.ts`), `chunks[0].metadata.hasTable` failed (`false` instead of `true`) and pipe-delimited Markdown table rows were not produced.
- **Root cause**: Inspecting raw `page.getTextContent().items` revealed that `pdfjs-dist` automatically synthesizes whitespace filler items such as `{ str: ' ', x: 87.73, w: 132.27, h: 0 }` spanning the entire horizontal gap between table columns. Including whitespace-only items updated `prevRightEdge` to `220`, collapsing the measured column gap to `0`.
- **Correction**: Updated `extractPdfPages` in `backend/src/services/pdfService.ts` to filter out whitespace-only text runs (`item.str.trim().length > 0`) before grouping lines, restoring accurate horizontal gap detection and Markdown table reconstruction (`19/19` tests passing).

### Incident 2: `pdfjs-dist` v5 `DocumentInitParameters` API Difference
- **What happened**: Initial `pdfService.ts` passed `isEvalSupported: false` in `pdfjsLib.getDocument(...)` based on older PDF.js 3.x/4.x conventions.
- **Correction**: Running `tsc --noEmit` immediately caught `TS2353` because `pdfjs-dist` v5 removed `isEvalSupported` from `DocumentInitParameters`. Removed the deprecated option and verified clean compilation.

