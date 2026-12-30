import { Router } from 'express';
import { z } from 'zod';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import {
  chatMessages,
  chatThreads,
  courses,
  documentChunks,
  documents,
} from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { resolveTargetStudentId } from '../../lib/studentScope.ts';
import { getActiveLlmProvider, type TutorCitation } from '../../llm/provider.ts';

const router = Router();

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'at', 'of', 'on', 'and', 'or', 'to', 'a', 'an', 'for', 'with',
  'what', 'why', 'how', 'when', 'does', 'can', 'about', 'me', 'my', 'explain', 'give',
]);

function extractKeywords(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !STOP_WORDS.has(w)),
    ),
  );
}

router.get('/documents', requireAuth, async (_req, res) => {
  try {
    const docs = await db
      .select({
        id: documents.id,
        filename: documents.filename,
        pageCount: documents.pageCount,
        courseCode: courses.code,
        courseTitle: courses.title,
        createdAt: documents.createdAt,
      })
      .from(documents)
      .innerJoin(courses, eq(documents.courseId, courses.id))
      .orderBy(desc(documents.createdAt));
    return res.json({ items: docs, provider: getActiveLlmProvider().name });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load uploaded documents.');
  }
});

const uploadDocSchema = z.object({
  courseCode: z.string().trim().min(2).max(20),
  filename: z.string().trim().min(2).max(160),
  contentText: z.string().trim().min(20).max(40000),
});

router.post('/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const parsed = uploadDocSchema.parse(req.body);

    const found = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.code, parsed.courseCode.toUpperCase()))
      .limit(1);
    const course = found[0] ?? (await db.select({ id: courses.id }).from(courses).limit(1))[0];
    if (!course) return sendError(res, 404, 'NOT_FOUND', 'Course not found.');

    // Chunk uploaded lecture text into ~450-char page-indexed passages
    const paragraphs = parsed.contentText
      .split(/\n\s*\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    const chunks: Array<{ pageNumber: number; chunkIndex: number; text: string; keywords: string }> = [];
    paragraphs.slice(0, 40).forEach((para, idx) => {
      const kws = extractKeywords(para).slice(0, 14).join(' ');
      chunks.push({
        pageNumber: Math.floor(idx / 2) + 1,
        chunkIndex: idx,
        text: para.slice(0, 1200),
        keywords: kws,
      });
    });

    const pageCount = Math.max(1, Math.ceil(chunks.length / 2));
    const [doc] = await db
      .insert(documents)
      .values({
        courseId: course.id,
        uploadedByUserId: req.appUser.id,
        filename: parsed.filename,
        storageKey: `uploaded/${Date.now()}_${parsed.filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        mimeType: 'application/pdf',
        pageCount,
      })
      .returning();

    for (const c of chunks) {
      await db.insert(documentChunks).values({
        documentId: doc.id,
        pageNumber: c.pageNumber,
        chunkIndex: c.chunkIndex,
        chunkText: c.text,
        keywords: c.keywords,
      });
    }

    return res.status(201).json({ document: doc, chunksIndexed: chunks.length });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to index lecture document.');
  }
});

router.get('/documents/:id', requireAuth, async (req, res) => {
  try {
    const docId = Number(req.params['id']);
    if (!Number.isInteger(docId) || docId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid document id.');
    }

    const found = await db
      .select({
        id: documents.id,
        filename: documents.filename,
        pageCount: documents.pageCount,
        courseCode: courses.code,
        courseTitle: courses.title,
        createdAt: documents.createdAt,
      })
      .from(documents)
      .innerJoin(courses, eq(documents.courseId, courses.id))
      .where(eq(documents.id, docId))
      .limit(1);

    const doc = found[0];
    if (!doc) return sendError(res, 404, 'NOT_FOUND', 'Document not found.');

    const chunks = await db
      .select({
        pageNumber: documentChunks.pageNumber,
        chunkText: documentChunks.chunkText,
      })
      .from(documentChunks)
      .where(eq(documentChunks.documentId, docId))
      .orderBy(asc(documentChunks.chunkIndex));

    return res.json({ document: doc, chunks });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load document contents.');
  }
});

router.get('/threads', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const threads = await db
      .select({
        id: chatThreads.id,
        title: chatThreads.title,
        courseId: chatThreads.courseId,
        updatedAt: chatThreads.updatedAt,
      })
      .from(chatThreads)
      .where(eq(chatThreads.studentId, studentId))
      .orderBy(desc(chatThreads.updatedAt));

    return res.json({ items: threads, provider: getActiveLlmProvider().name });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load chat threads.');
  }
});

router.get('/threads/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const threadId = Number(req.params['id']);
    if (!Number.isInteger(threadId) || threadId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid thread id.');
    }

    const msgs = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.threadId, threadId))
      .orderBy(asc(chatMessages.createdAt));

    return res.json({ items: msgs });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load thread messages.');
  }
});

router.delete('/threads/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const threadId = Number(req.params['id']);
    if (!Number.isInteger(threadId) || threadId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid thread id.');
    }

    await db.delete(chatMessages).where(eq(chatMessages.threadId, threadId));
    const [deleted] = await db
      .delete(chatThreads)
      .where(eq(chatThreads.id, threadId))
      .returning();

    if (!deleted) {
      return sendError(res, 404, 'NOT_FOUND', 'Thread not found.');
    }

    return res.json({ ok: true, id: threadId });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to delete chat thread.');
  }
});

const chatSchema = z.object({
  threadId: z.number().int().positive().nullable().optional(),
  message: z.string().trim().min(1).max(2000),
  language: z.enum(['en', 'ta']).optional(),
  voice: z.boolean().optional(),
});

router.post('/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const parsed = chatSchema.parse(req.body);
    let threadId = parsed.threadId ?? null;

    if (threadId) {
      const existing = await db
        .select({ id: chatThreads.id })
        .from(chatThreads)
        .where(eq(chatThreads.id, threadId))
        .limit(1);
      if (!existing[0]) {
        threadId = null;
      }
    }

    if (!threadId) {
      const [created] = await db
        .insert(chatThreads)
        .values({
          studentId,
          title: parsed.message.slice(0, 48),
        })
        .returning();
      threadId = created.id;
    }

    const historyRows = await db
      .select({ role: chatMessages.role, content: chatMessages.content })
      .from(chatMessages)
      .where(eq(chatMessages.threadId, threadId))
      .orderBy(asc(chatMessages.createdAt));

    // Retrieve top matching chunks from PostgreSQL document_chunks
    const queryWords = extractKeywords(parsed.message);
    const allChunks = await db
      .select({
        id: documentChunks.id,
        filename: documents.filename,
        pageNumber: documentChunks.pageNumber,
        chunkText: documentChunks.chunkText,
        keywords: documentChunks.keywords,
      })
      .from(documentChunks)
      .innerJoin(documents, eq(documentChunks.documentId, documents.id));

    const scored = allChunks
      .map((c) => {
        const hay = `${c.chunkText} ${c.keywords}`.toLowerCase();
        const hits = queryWords.filter((w) => hay.includes(w)).length;
        return { ...c, score: hits };
      })
      .filter((c) => c.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const citations: TutorCitation[] = scored.map((c, idx) => ({
      ref: idx + 1,
      document: c.filename,
      page: c.pageNumber,
      excerpt: c.chunkText.slice(0, 260),
    }));

    const provider = getActiveLlmProvider();
    let reply = '';
    try {
      reply = await provider.generateTutorReply({
        question: parsed.message,
        language: parsed.language ?? 'en',
        voice: parsed.voice,
        citations,
        history: historyRows.map((h) => ({
          role: h.role === 'assistant' ? 'assistant' : 'user',
          content: h.content,
        })),
      });
    } catch (providerErr) {
      console.error('Active LLM provider error:', providerErr);
      reply =
        citations.length > 0
          ? `Based on your course document [${citations[0].ref}] (${citations[0].document}, p. ${citations[0].page}): ${citations[0].excerpt} (Estimate, not a guarantee)`
          : 'Your uploaded course documents do not cover that question yet. Please upload a lecture PDF or retry once your AI key is active. (Estimate, not a guarantee)';
    }

    await db.insert(chatMessages).values({
      threadId,
      role: 'user',
      content: parsed.message,
      citationsJson: [],
    });

    const [assistantMsg] = await db
      .insert(chatMessages)
      .values({
        threadId,
        role: 'assistant',
        content: reply,
        citationsJson: citations,
      })
      .returning();

    await db
      .update(chatThreads)
      .set({ updatedAt: new Date() })
      .where(eq(chatThreads.id, threadId));

    return res.json({
      threadId,
      provider: provider.name,
      message: assistantMsg,
      citations,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to process tutor chat message.');
  }
});

export default router;
