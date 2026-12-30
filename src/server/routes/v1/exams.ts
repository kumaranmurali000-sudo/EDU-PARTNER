import { Router } from 'express';
import { z } from 'zod';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { courses, exams, reminders, students } from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { resolveTargetStudentId } from '../../lib/studentScope.ts';

const router = Router();

const createReminderSchema = z.object({
  text: z.string().trim().min(2).max(240),
  examId: z.number().int().positive().nullable().optional(),
  dueAt: z.string().trim().max(32).nullable().optional(),
});

const updateReminderSchema = z.object({
  isDone: z.boolean().optional(),
  text: z.string().trim().min(2).max(240).optional(),
});

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    }
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) {
      return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');
    }

    const typeFilter = typeof req.query['type'] === 'string' ? req.query['type'].trim().toLowerCase() : 'all';

    const examRows = await db
      .select({
        id: exams.id,
        courseId: exams.courseId,
        code: courses.code,
        title: courses.title,
        examDate: exams.examDate,
        startTime: exams.startTime,
        endTime: exams.endTime,
        hall: exams.hall,
        seatNo: exams.seatNo,
        examType: exams.examType,
        syllabusNote: exams.syllabusNote,
      })
      .from(exams)
      .innerJoin(courses, eq(exams.courseId, courses.id))
      .orderBy(asc(exams.examDate));

    const filteredExams = examRows.filter((e) => typeFilter === 'all' || e.examType === typeFilter);

    const [studentInfo] = await db
      .select({ rollNo: students.rollNo })
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);

    const reminderRows = await db
      .select({
        id: reminders.id,
        examId: reminders.examId,
        text: reminders.text,
        isDone: reminders.isDone,
        dueAt: reminders.dueAt,
        createdAt: reminders.createdAt,
      })
      .from(reminders)
      .where(eq(reminders.studentId, studentId))
      .orderBy(desc(reminders.createdAt));

    return res.json({
      hallTicket: `HT-${studentInfo?.rollNo ?? '21CSE048'}`,
      totalPapers: examRows.length,
      coreCount: examRows.filter((e) => e.examType === 'core').length,
      electiveCount: examRows.filter((e) => e.examType === 'elective').length,
      exams: filteredExams,
      reminders: reminderRows,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load exam schedule.');
  }
});

router.post('/reminders', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const parsed = createReminderSchema.parse(req.body);
    const [created] = await db
      .insert(reminders)
      .values({
        studentId,
        examId: parsed.examId ?? null,
        text: parsed.text,
        dueAt: parsed.dueAt ?? null,
        isDone: false,
      })
      .returning();

    return res.status(201).json({ reminder: created });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to save reminder.');
  }
});

router.patch('/reminders/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid reminder id.');
    }

    const parsed = updateReminderSchema.parse(req.body);
    const [updated] = await db
      .update(reminders)
      .set({
        ...(parsed.isDone !== undefined ? { isDone: parsed.isDone } : {}),
        ...(parsed.text !== undefined ? { text: parsed.text } : {}),
      })
      .where(and(eq(reminders.id, id), eq(reminders.studentId, studentId)))
      .returning();

    if (!updated) return sendError(res, 404, 'NOT_FOUND', 'Reminder not found.');
    return res.json({ reminder: updated });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to update reminder.');
  }
});

router.delete('/reminders/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid reminder id.');
    }

    const deleted = await db
      .delete(reminders)
      .where(and(eq(reminders.id, id), eq(reminders.studentId, studentId)))
      .returning({ id: reminders.id });

    if (!deleted[0]) return sendError(res, 404, 'NOT_FOUND', 'Reminder not found.');
    return res.json({ ok: true, id: deleted[0].id });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to delete reminder.');
  }
});

export default router;
