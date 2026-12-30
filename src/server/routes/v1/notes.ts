import { Router } from 'express';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { bookmarks, courses, notes } from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';

const router = Router();

const createLinkSchema = z.object({
  title: z.string().trim().min(2).max(160),
  url: z
    .string()
    .trim()
    .url()
    .refine(
      (value) => {
        try {
          const parsed = new URL(value);
          return parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          return false;
        }
      },
      { message: 'Only http:// or https:// links are allowed.' },
    ),
  courseCode: z.string().trim().max(20).optional(),
  summary: z.string().trim().max(240).optional(),
});

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');

    const courseFilter = typeof req.query['course'] === 'string' ? req.query['course'].trim().toUpperCase() : '';
    const savedOnly = req.query['saved'] === 'true';

    const noteRows = await db
      .select({
        id: notes.id,
        title: notes.title,
        summary: notes.summary,
        markdownBody: notes.markdownBody,
        fileUrl: notes.fileUrl,
        noteType: notes.noteType,
        isDirectLink: notes.isDirectLink,
        courseCode: courses.code,
        courseTitle: courses.title,
        createdAt: notes.createdAt,
      })
      .from(notes)
      .innerJoin(courses, eq(notes.courseId, courses.id))
      .orderBy(desc(notes.createdAt));

    const userBookmarks = await db
      .select({ noteId: bookmarks.noteId })
      .from(bookmarks)
      .where(eq(bookmarks.userId, req.appUser.id));

    const bookmarkedIds = new Set(userBookmarks.map((b) => b.noteId));

    const enriched = noteRows.map((n) => ({
      id: n.id,
      title: n.title,
      summary: n.summary,
      markdownBody: n.markdownBody,
      fileUrl: n.fileUrl,
      noteType: n.noteType,
      isDirectLink: n.isDirectLink,
      courseCode: n.courseCode,
      courseTitle: n.courseTitle,
      saved: bookmarkedIds.has(n.id),
      createdAt: n.createdAt,
    }));

    const courseNotes = enriched.filter((n) => !n.isDirectLink).filter((n) => {
      if (savedOnly && !n.saved) return false;
      if (courseFilter && courseFilter !== 'ALL' && n.courseCode !== courseFilter) return false;
      return true;
    });

    const directLinks = enriched.filter((n) => n.isDirectLink);

    return res.json({
      items: courseNotes,
      directLinks,
      savedCount: enriched.filter((n) => n.saved && !n.isDirectLink).length,
      linksCount: directLinks.length,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load notes and links.');
  }
});

router.post('/:id/bookmark', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const noteId = Number(req.params['id']);
    if (!Number.isInteger(noteId) || noteId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid note id.');
    }

    const existing = await db
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .where(and(eq(bookmarks.userId, req.appUser.id), eq(bookmarks.noteId, noteId)))
      .limit(1);

    if (existing[0]) {
      await db.delete(bookmarks).where(eq(bookmarks.id, existing[0].id));
      return res.json({ noteId, saved: false });
    }

    await db
      .insert(bookmarks)
      .values({ userId: req.appUser.id, noteId })
      .onConflictDoNothing();
    return res.json({ noteId, saved: true });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to toggle bookmark.');
  }
});

router.post('/bookmark-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const allNotes = await db
      .select({ id: notes.id })
      .from(notes)
      .where(eq(notes.isDirectLink, false));
    for (const n of allNotes) {
      await db
        .insert(bookmarks)
        .values({ userId: req.appUser.id, noteId: n.id })
        .onConflictDoNothing();
    }
    return res.json({ ok: true, count: allNotes.length });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to bookmark notes.');
  }
});

router.post('/links', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const parsed = createLinkSchema.parse(req.body);

    const targetCode = (parsed.courseCode || 'CS301').toUpperCase();
    const courseRows = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.code, targetCode))
      .limit(1);
    const fallbackCourse = courseRows[0] ?? (await db.select({ id: courses.id }).from(courses).limit(1))[0];
    if (!fallbackCourse) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'No courses exist to attach this link.');
    }

    const hostname = new URL(parsed.url).hostname;
    const [created] = await db
      .insert(notes)
      .values({
        courseId: fallbackCourse.id,
        uploadedByUserId: req.appUser.id,
        title: parsed.title,
        summary: parsed.summary || `${hostname} • Added link`,
        markdownBody: '',
        fileUrl: parsed.url,
        noteType: 'link',
        isDirectLink: true,
      })
      .returning();

    return res.status(201).json({ link: created });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to add study link.');
  }
});

export default router;
