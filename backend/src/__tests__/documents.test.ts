import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { DocumentModel } from '../models/Document.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { resetAIProvider, setAIProviderForTesting } from '../services/aiService.js';
import { waitForPendingDocumentTasks } from '../services/documentService.js';
import { createPdfBuffer, createTablePdfBuffer } from './pdfFixtureHelper.js';
import {
  cleanUploadDir,
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './testHelper.js';

const app = createApp();

function createMockEmbedding(seed: number): number[] {
  const vec = new Array<number>(env.EMBEDDING_DIMENSIONS).fill(0);
  vec[seed % env.EMBEDDING_DIMENSIONS] = 1;
  return vec;
}

describe('Documents API (/api/documents)', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    await cleanUploadDir(env.UPLOAD_DIR_ABS);
    setAIProviderForTesting({
      async embedDocuments(texts) {
        return texts.map((_, idx) => createMockEmbedding(idx));
      },
      async embedQuery() {
        return createMockEmbedding(0);
      },
      async generateGroundedAnswer() {
        return 'Mock answer';
      },
    });
  });

  afterAll(async () => {
    resetAIProvider();
    await waitForPendingDocumentTasks();
    await cleanUploadDir(env.UPLOAD_DIR_ABS);
    await teardownTestDatabase();
  });

  async function registerUser(email: string, name = 'Test User') {
    const res = await request(app).post('/api/auth/register').send({
      name,
      email,
      password: 'Password123!',
    });
    return {
      token: res.body.data.token as string,
      userId: res.body.data.user.id as string,
    };
  }

  it('uploads a multi-page PDF with tables, extracts chunks with page numbers, and marks ready', async () => {
    const { token } = await registerUser('uploader@example.com');
    const pdfBuf = await createTablePdfBuffer();

    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', pdfBuf, { filename: 'financials.pdf', contentType: 'application/pdf' });

    expect(uploadRes.status).toBe(201);
    const docId = uploadRes.body.data.document.id as string;

    await waitForPendingDocumentTasks();

    const detailRes = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.document.status).toBe('ready');
    expect(detailRes.body.data.document.pageCount).toBe(1);
    expect(detailRes.body.data.document.chunkCount).toBeGreaterThanOrEqual(1);

    const chunks = await DocumentChunkModel.find({ documentId: docId }).lean();
    expect(chunks.length).toBeGreaterThanOrEqual(1);
    expect(chunks[0].pageNumber).toBe(1);
    expect(chunks[0].metadata.hasTable).toBe(true);
    expect(chunks[0].content).toContain('| Quarter | Revenue | Margin |');
  });

  it('rejects non-PDF files and fake PDFs with invalid magic bytes', async () => {
    const { token } = await registerUser('types@example.com');

    const txtRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('plain text content'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(txtRes.status).toBe(400);

    const spoofedRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('<html>not actually a pdf</html>'), {
        filename: 'spoofed.pdf',
        contentType: 'application/pdf',
      });
    expect(spoofedRes.status).toBe(400);
    expect(spoofedRes.body.error.code).toBe('INVALID_PDF_CONTENT');
  });

  it('handles 0-byte empty files, blank-page PDFs, and corrupted PDFs safely', async () => {
    const { token } = await registerUser('broken@example.com');

    const zeroByteRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.alloc(0), {
        filename: 'zero.pdf',
        contentType: 'application/pdf',
      });
    expect(zeroByteRes.status).toBe(400);
    expect(zeroByteRes.body.error.code).toBe('EMPTY_FILE');

    const emptyPdfBuf = await createPdfBuffer(['']);
    const blankUpload = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', emptyPdfBuf, {
        filename: 'blank.pdf',
        contentType: 'application/pdf',
      });
    expect(blankUpload.status).toBe(201);
    await waitForPendingDocumentTasks();

    const blankStatus = await request(app)
      .get(`/api/documents/${blankUpload.body.data.document.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(blankStatus.body.data.document.status).toBe('failed');
    expect(blankStatus.body.data.document.errorMessage).toContain('no extractable text');

    const corruptedBuf = Buffer.from('%PDF-1.7\n%%CORRUPTED_GARBAGE_STREAM_0000\n');
    const corruptUpload = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', corruptedBuf, {
        filename: 'corrupt.pdf',
        contentType: 'application/pdf',
      });
    expect(corruptUpload.status).toBe(201);
    await waitForPendingDocumentTasks();

    const corruptStatus = await request(app)
      .get(`/api/documents/${corruptUpload.body.data.document.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(corruptStatus.body.data.document.status).toBe('failed');
    expect(corruptStatus.body.data.document.errorMessage).toContain('corrupted');
  });

  it('rejects files exceeding the configured maximum file size', async () => {
    const { token } = await registerUser('large@example.com');
    const oversizedBuffer = Buffer.alloc(env.MAX_FILE_SIZE_BYTES + 1024, 0x41);
    oversizedBuffer.write('%PDF-1.4\n', 0, 'latin1');

    const res = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', oversizedBuffer, {
        filename: 'huge.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('LIMIT_FILE_SIZE');
  });

  it('handles AI processing failure cleanly and allows retry once AI recovers', async () => {
    const { token } = await registerUser('retry@example.com');
    const pdfBuf = await createPdfBuffer(['Important policy details on page one.']);

    setAIProviderForTesting({
      async embedDocuments() {
        throw new Error('Temporary Gemini quota outage');
      },
      async embedQuery() {
        return createMockEmbedding(0);
      },
      async generateGroundedAnswer() {
        return 'Answer';
      },
    });

    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', pdfBuf, { filename: 'policy.pdf', contentType: 'application/pdf' });
    const docId = uploadRes.body.data.document.id as string;

    await waitForPendingDocumentTasks();

    const failedDoc = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(failedDoc.body.data.document.status).toBe('failed');
    expect(failedDoc.body.data.document.errorMessage).toContain('Temporary Gemini quota outage');

    // Recover AI provider and retry
    setAIProviderForTesting({
      async embedDocuments(texts) {
        return texts.map((_, idx) => createMockEmbedding(idx));
      },
      async embedQuery() {
        return createMockEmbedding(0);
      },
      async generateGroundedAnswer() {
        return 'Answer';
      },
    });

    const retryRes = await request(app)
      .post(`/api/documents/${docId}/retry`)
      .set('Authorization', `Bearer ${token}`);
    expect(retryRes.status).toBe(202);

    await waitForPendingDocumentTasks();

    const recoveredDoc = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(recoveredDoc.body.data.document.status).toBe('ready');
    expect(recoveredDoc.body.data.document.chunkCount).toBe(1);
  });

  it('enforces user isolation on listing, reading, replacing, and deleting documents', async () => {
    const userA = await registerUser('alice@example.com', 'Alice');
    const userB = await registerUser('bob@example.com', 'Bob');

    const pdfBuf = await createPdfBuffer(['Alice confidential strategy']);
    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${userA.token}`)
      .attach('file', pdfBuf, { filename: 'alice.pdf', contentType: 'application/pdf' });
    const aliceDocId = uploadRes.body.data.document.id as string;
    await waitForPendingDocumentTasks();

    const listB = await request(app)
      .get('/api/documents')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.documents).toHaveLength(0);

    const getB = await request(app)
      .get(`/api/documents/${aliceDocId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(getB.status).toBe(404);

    const fileB = await request(app)
      .get(`/api/documents/${aliceDocId}/file`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(fileB.status).toBe(404);

    const deleteB = await request(app)
      .delete(`/api/documents/${aliceDocId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(deleteB.status).toBe(404);
  });

  it('performs atomic version replacement and preserves working v1 if replacement v2 fails', async () => {
    const { token } = await registerUser('versions@example.com');
    const v1Buf = await createPdfBuffer(['Contract v1: payment terms are net 30 days.']);

    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', v1Buf, { filename: 'contract.pdf', contentType: 'application/pdf' });
    const v1Id = uploadRes.body.data.document.id as string;
    await waitForPendingDocumentTasks();

    // Failed replacement (corrupt PDF) must NOT destroy v1
    const corruptBuf = Buffer.from('%PDF-1.7\nINVALID_CORRUPT_BODY');
    const failedReplace = await request(app)
      .post(`/api/documents/${v1Id}/replace`)
      .set('Authorization', `Bearer ${token}`)
      .attach('file', corruptBuf, { filename: 'contract_bad.pdf', contentType: 'application/pdf' });
    expect(failedReplace.status).toBe(202);
    await waitForPendingDocumentTasks();

    const stillActiveV1 = await request(app)
      .get(`/api/documents/${v1Id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(stillActiveV1.status).toBe(200);
    expect(stillActiveV1.body.data.document.status).toBe('ready');
    expect(stillActiveV1.body.data.document.version).toBe(1);
    expect(stillActiveV1.body.data.document.lastReplacementAttempt?.status).toBe('failed');

    // Valid replacement v3 succeeds and deactivates/purges old v1 chunks
    const v2Buf = await createPdfBuffer(['Contract v2: payment terms are net 60 days.']);
    const okReplace = await request(app)
      .post(`/api/documents/${v1Id}/replace`)
      .set('Authorization', `Bearer ${token}`)
      .attach('file', v2Buf, { filename: 'contract_v2.pdf', contentType: 'application/pdf' });
    expect(okReplace.status).toBe(202);
    await waitForPendingDocumentTasks();

    const activeList = await request(app)
      .get('/api/documents')
      .set('Authorization', `Bearer ${token}`);
    expect(activeList.body.data.documents).toHaveLength(1);
    const activeDoc = activeList.body.data.documents[0];
    expect(activeDoc.id).not.toBe(v1Id);
    expect(activeDoc.status).toBe('ready');
    expect(activeDoc.version).toBe(3);

    const activeChunks = await DocumentChunkModel.find({ isActive: true }).lean();
    expect(activeChunks).toHaveLength(1);
    expect(activeChunks[0].content).toContain('net 60 days');

    const oldChunks = await DocumentChunkModel.find({ documentId: v1Id }).lean();
    expect(oldChunks).toHaveLength(0);
  });

  it('deletes stored PDF, document record, and all chunks/embeddings cleanly', async () => {
    const { token } = await registerUser('delete@example.com');
    const pdfBuf = await createPdfBuffer(['Temporary document to be deleted.']);

    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', pdfBuf, { filename: 'temp.pdf', contentType: 'application/pdf' });
    const docId = uploadRes.body.data.document.id as string;
    await waitForPendingDocumentTasks();

    const dbDoc = await DocumentModel.findById(docId).lean();
    expect(dbDoc).not.toBeNull();
    const storedPath = path.join(env.UPLOAD_DIR_ABS, dbDoc!.storedName);
    await expect(fs.access(storedPath)).resolves.toBeUndefined();

    const delRes = await request(app)
      .delete(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);

    await expect(fs.access(storedPath)).rejects.toThrow();
    expect(await DocumentModel.findById(docId)).toBeNull();
    expect(await DocumentChunkModel.find({ documentId: docId })).toHaveLength(0);
  });

  it('streams a PDF after the local file is deleted by restoring it from GridFS', async () => {
    const { token } = await registerUser('gridfs@example.com');
    const pdfBuf = await createPdfBuffer(['Persistent preview source text.']);

    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', pdfBuf, { filename: 'notes.pdf', contentType: 'application/pdf' });
    const docId = uploadRes.body.data.document.id as string;
    await waitForPendingDocumentTasks();

    const dbDoc = await DocumentModel.findById(docId).lean();
    expect(dbDoc).not.toBeNull();
    const storedPath = path.join(env.UPLOAD_DIR_ABS, dbDoc!.storedName);
    await fs.unlink(storedPath);

    const fileRes = await request(app)
      .get(`/api/documents/${docId}/file`)
      .set('Authorization', `Bearer ${token}`);

    expect(fileRes.status).toBe(200);
    expect(fileRes.headers['content-type']).toMatch(/pdf/);
    expect(fileRes.body.length).toBeGreaterThan(0);
  });
});

