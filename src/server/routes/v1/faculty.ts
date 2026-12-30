import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import {
  attendanceRecords,
  attendanceSessions,
  auditLogs,
  courses,
  faculty,
  notes,
  students,
  users,
} from '../../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { createSignedQrToken } from './attendance.ts';

const router = Router();

async function resolveFacultyId(appUserId: number, existingFacultyId: number | null): Promise<number | null> {
  if (existingFacultyId) return existingFacultyId;
  const rows = await db.select({ id: faculty.id }).from(faculty).limit(1);
  return rows[0]?.id ?? null;
}

router.get('/dashboard', requireAuth, requireRole('faculty', 'admin'), async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');

    const cohortRows = await db
      .select({
        id: students.id,
        rollNo: students.rollNo,
        fullName: users.fullName,
        cgpa: students.cgpa,
        attendancePct: students.attendancePct,
        semester: students.semester,
        section: students.section,
      })
      .from(students)
      .innerJoin(users, eq(students.userId, users.id))
      .orderBy(asc(students.attendancePct));

    const facultyCourses = await db
      .select({
        id: courses.id,
        code: courses.code,
        title: courses.title,
        syllabusPct: courses.syllabusPct,
      })
      .from(courses)
      .orderBy(asc(courses.code));

    const activeSessRows = await db
      .select({
        id: attendanceSessions.id,
        courseId: attendanceSessions.courseId,
        courseCode: courses.code,
        pinCode: attendanceSessions.pinCode,
        room: attendanceSessions.room,
        expiresAt: attendanceSessions.expiresAt,
        active: attendanceSessions.active,
      })
      .from(attendanceSessions)
      .innerJoin(courses, eq(attendanceSessions.courseId, courses.id))
      .where(eq(attendanceSessions.active, true))
      .orderBy(desc(attendanceSessions.createdAt))
      .limit(1);

    let activeSession = null;
    if (activeSessRows[0]) {
      const remainingSeconds = Math.floor((activeSessRows[0].expiresAt.getTime() - Date.now()) / 1000);
      if (remainingSeconds <= 0) {
        await db
          .update(attendanceSessions)
          .set({ active: false })
          .where(eq(attendanceSessions.id, activeSessRows[0].id));
      } else {
        const signed = createSignedQrToken(activeSessRows[0].id, remainingSeconds);
        activeSession = {
          ...activeSessRows[0],
          qrToken: signed.token,
          checkedInCount: (
            await db
              .select({ id: attendanceRecords.id })
              .from(attendanceRecords)
              .where(eq(attendanceRecords.sessionId, activeSessRows[0].id))
          ).length,
        };
      }
    }

    const recentRecords = await db
      .select({
        id: attendanceRecords.id,
        sessionId: attendanceRecords.sessionId,
        studentName: users.fullName,
        rollNo: students.rollNo,
        courseCode: courses.code,
        status: attendanceRecords.status,
        method: attendanceRecords.method,
        checkedInAt: attendanceRecords.checkedInAt,
      })
      .from(attendanceRecords)
      .innerJoin(students, eq(attendanceRecords.studentId, students.id))
      .innerJoin(users, eq(students.userId, users.id))
      .innerJoin(courses, eq(attendanceRecords.courseId, courses.id))
      .orderBy(desc(attendanceRecords.checkedInAt))
      .limit(12);

    return res.json({
      cohort: cohortRows.map((s) => ({
        ...s,
        supportLevel: s.attendancePct < 80 || s.cgpa < 7.6 ? 'Check-In Suggested' : 'On Track',
      })),
      courses: facultyCourses,
      activeSession,
      recentRecords,
      studentsNeedingSupport: cohortRows.filter((s) => s.attendancePct < 80 || s.cgpa < 7.6).length,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load faculty dashboard.');
  }
});

const rotateQrSchema = z.object({
  courseCode: z.string().trim().min(2).max(20).optional(),
  room: z.string().trim().min(2).max(40).optional(),
  ttlMinutes: z.number().int().min(1).max(30).optional(),
});

router.post('/sessions/rotate', requireAuth, requireRole('faculty', 'admin'), async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const parsed = rotateQrSchema.parse(req.body ?? {});
    const facultyId = await resolveFacultyId(req.appUser.id, req.appUser.facultyId);
    if (!facultyId) return sendError(res, 400, 'VALIDATION_ERROR', 'No faculty profile available.');

    const courseCode = (parsed.courseCode || 'CS301').toUpperCase();
    const courseRows = await db
      .select({ id: courses.id, code: courses.code })
      .from(courses)
      .where(eq(courses.code, courseCode))
      .limit(1);
    const course = courseRows[0] ?? (await db.select({ id: courses.id, code: courses.code }).from(courses).limit(1))[0];
    if (!course) return sendError(res, 404, 'NOT_FOUND', 'Course not found.');

    // Deactivate prior active sessions for this course
    await db
      .update(attendanceSessions)
      .set({ active: false })
      .where(eq(attendanceSessions.courseId, course.id));

    const pinCode = String(crypto.randomInt(100000, 999999));
    const ttlSeconds = (parsed.ttlMinutes ?? 5) * 60;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    const tokenHash = crypto.createHash('sha256').update(`${pinCode}-${Date.now()}`).digest('hex');

    const [created] = await db
      .insert(attendanceSessions)
      .values({
        courseId: course.id,
        facultyId,
        tokenHash,
        pinCode,
        room: parsed.room || 'LH-204',
        expiresAt,
        active: true,
      })
      .returning();

    const signed = createSignedQrToken(created.id, ttlSeconds);

    await db.insert(auditLogs).values({
      actorUserId: req.appUser.id,
      action: 'ATTENDANCE_QR_ROTATED',
      entityType: 'attendance_session',
      entityId: String(created.id),
      metadataJson: { courseCode: course.code, room: created.room },
    });

    return res.status(201).json({
      session: {
        ...created,
        courseCode: course.code,
        qrToken: signed.token,
        checkedInCount: 0,
      },
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to rotate QR attendance session.');
  }
});

router.post('/sessions/:id/end', requireAuth, requireRole('faculty', 'admin'), async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const sessionId = Number(req.params['id']);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid session id.');
    }

    const [updated] = await db
      .update(attendanceSessions)
      .set({ active: false })
      .where(eq(attendanceSessions.id, sessionId))
      .returning();

    if (!updated) return sendError(res, 404, 'NOT_FOUND', 'Attendance session not found.');

    await db.insert(auditLogs).values({
      actorUserId: req.appUser.id,
      action: 'ATTENDANCE_QR_ENDED',
      entityType: 'attendance_session',
      entityId: String(sessionId),
      metadataJson: { room: updated.room },
    });

    return res.json({ session: updated });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to end attendance session.');
  }
});

const correctSchema = z.object({
  status: z.enum(['present', 'late', 'absent', 'excused']),
  reason: z.string().trim().min(3).max(240),
});

router.patch('/attendance/:recordId', requireAuth, requireRole('faculty', 'admin'), async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const recordId = Number(req.params['recordId']);
    if (!Number.isInteger(recordId) || recordId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid attendance record id.');
    }

    const parsed = correctSchema.parse(req.body);
    const [updated] = await db
      .update(attendanceRecords)
      .set({
        status: parsed.status,
        method: 'manual',
        correctedByUserId: req.appUser.id,
        correctionReason: parsed.reason,
      })
      .where(eq(attendanceRecords.id, recordId))
      .returning();

    if (!updated) return sendError(res, 404, 'NOT_FOUND', 'Attendance record not found.');

    await db.insert(auditLogs).values({
      actorUserId: req.appUser.id,
      action: 'ATTENDANCE_MANUAL_CORRECTION',
      entityType: 'attendance_record',
      entityId: String(recordId),
      metadataJson: { newStatus: parsed.status, reason: parsed.reason },
    });

    return res.json({ record: updated });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to update attendance record.');
  }
});

const recapSchema = z.object({
  courseCode: z.string().trim().min(2).max(20),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(800),
});

router.post('/recap', requireAuth, requireRole('faculty', 'admin'), async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const parsed = recapSchema.parse(req.body);
    const found = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.code, parsed.courseCode.toUpperCase()))
      .limit(1);
    if (!found[0]) return sendError(res, 404, 'NOT_FOUND', 'Course not found.');

    const [note] = await db
      .insert(notes)
      .values({
        courseId: found[0].id,
        uploadedByUserId: req.appUser.id,
        title: parsed.title,
        summary: parsed.summary,
        markdownBody: `# ${parsed.title}\n\n${parsed.summary}\n`,
        noteType: 'notes',
        isDirectLink: false,
      })
      .returning();

    return res.status(201).json({ note });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to publish class recap note.');
  }
});

export default router;
