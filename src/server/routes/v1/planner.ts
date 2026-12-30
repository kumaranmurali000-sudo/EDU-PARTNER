import { Router } from 'express';
import { z } from 'zod';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { courses, students, studyBlocks } from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { resolveTargetStudentId } from '../../lib/studentScope.ts';

const router = Router();

const createBlockSchema = z.object({
  dayKey: z.enum(['thu', 'fri', 'sat']),
  title: z.string().trim().min(2).max(160),
  startLabel: z.string().trim().min(2).max(40),
  durationMins: z.number().int().min(10).max(360).optional(),
  priority: z.enum(['high', 'medium', 'calm']).optional(),
  courseCode: z.string().trim().max(20).optional(),
});

const updateBlockSchema = z.object({
  isDone: z.boolean(),
});

router.get('/blocks', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const rows = await db
      .select({
        id: studyBlocks.id,
        dayKey: studyBlocks.dayKey,
        startLabel: studyBlocks.startLabel,
        title: studyBlocks.title,
        durationMins: studyBlocks.durationMins,
        priority: studyBlocks.priority,
        isDone: studyBlocks.isDone,
        courseCode: courses.code,
      })
      .from(studyBlocks)
      .leftJoin(courses, eq(studyBlocks.courseId, courses.id))
      .where(eq(studyBlocks.studentId, studentId))
      .orderBy(asc(studyBlocks.id));

    const [studentInfo] = await db
      .select({ streakDays: students.streakDays })
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);

    const doneBlocks = rows.filter((r) => r.isDone);
    const totalMins = rows.reduce((sum, r) => sum + r.durationMins, 0);
    const doneMins = doneBlocks.reduce((sum, r) => sum + r.durationMins, 0);

    return res.json({
      items: rows,
      doneCount: doneBlocks.length,
      totalCount: rows.length,
      plannedHours: Number((totalMins / 60).toFixed(1)),
      completedHours: Number((doneMins / 60).toFixed(1)),
      streakDays: studentInfo?.streakDays ?? 5,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load study planner.');
  }
});

router.post('/blocks', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const parsed = createBlockSchema.parse(req.body);
    let courseId: number | null = null;
    if (parsed.courseCode) {
      const found = await db
        .select({ id: courses.id })
        .from(courses)
        .where(eq(courses.code, parsed.courseCode.toUpperCase()))
        .limit(1);
      courseId = found[0]?.id ?? null;
    }

    const [created] = await db
      .insert(studyBlocks)
      .values({
        studentId,
        courseId,
        dayKey: parsed.dayKey,
        startLabel: parsed.startLabel,
        title: parsed.title,
        durationMins: parsed.durationMins ?? 60,
        priority: parsed.priority ?? 'medium',
        isDone: false,
      })
      .returning();

    return res.status(201).json({ block: created });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to add study block.');
  }
});

router.patch('/blocks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid study block id.');
    }

    const { isDone } = updateBlockSchema.parse(req.body);
    const [updated] = await db
      .update(studyBlocks)
      .set({ isDone })
      .where(and(eq(studyBlocks.id, id), eq(studyBlocks.studentId, studentId)))
      .returning();

    if (!updated) return sendError(res, 404, 'NOT_FOUND', 'Study block not found.');
    return res.json({ block: updated });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to update study block.');
  }
});

router.delete('/blocks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid study block id.');
    }

    const deleted = await db
      .delete(studyBlocks)
      .where(and(eq(studyBlocks.id, id), eq(studyBlocks.studentId, studentId)))
      .returning({ id: studyBlocks.id });

    if (!deleted[0]) return sendError(res, 404, 'NOT_FOUND', 'Study block not found.');
    return res.json({ ok: true, id: deleted[0].id });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to remove study block.');
  }
});

export default router;
