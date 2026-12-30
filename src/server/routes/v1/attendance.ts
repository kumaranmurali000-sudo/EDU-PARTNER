import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import {
  attendanceRecords,
  attendanceSessions,
  courses,
  enrollments,
  students,
} from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { resolveTargetStudentId } from '../../lib/studentScope.ts';

const router = Router();

// Server-side QR signing key with in-memory random fallback
const QR_SECRET = process.env['QR_SIGNING_SECRET'] || crypto.randomBytes(32).toString('hex');

export function createSignedQrToken(sessionId: number, ttlSeconds = 120): { token: string; expiresAt: Date } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const nonce = crypto.randomBytes(6).toString('hex');
  const payload = `${sessionId}.${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', QR_SECRET).update(payload).digest('hex').slice(0, 24);
  return { token: `${payload}.${sig}`, expiresAt: new Date(exp * 1000) };
}

export function extractRawQrToken(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.includes('://') || trimmed.includes('?')) {
    try {
      const url = new URL(trimmed, 'http://localhost');
      const qp = url.searchParams.get('qr') || url.searchParams.get('token');
      if (qp) return qp.trim();
    } catch {
      // Fall through to raw token handling
    }
  }
  return trimmed;
}

export function verifySignedQrToken(token: string): { valid: boolean; sessionId?: number; expired?: boolean } {
  const raw = extractRawQrToken(token);
  const parts = raw.split('.');
  if (parts.length !== 4) return { valid: false };
  const [sidStr, expStr, nonce, sig] = parts;
  const sessionId = Number(sidStr);
  const exp = Number(expStr);
  if (!Number.isInteger(sessionId) || !Number.isInteger(exp) || !nonce || !sig) {
    return { valid: false };
  }
  const expectedSig = crypto
    .createHmac('sha256', QR_SECRET)
    .update(`${sidStr}.${expStr}.${nonce}`)
    .digest('hex')
    .slice(0, 24);

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }
  if (exp < Math.floor(Date.now() / 1000)) {
    return { valid: false, expired: true };
  }
  return { valid: true, sessionId };
}

export function computeThresholdBuffer(attended: number, total: number) {
  if (total <= 0) return { pct: 100, status: 'safe' as const, canSkip: 0, needToAttend: 0 };
  const pct = (attended / total) * 100;
  if (pct >= 75) {
    const canSkip = Math.max(0, Math.floor((attended - 0.75 * total) / 0.75));
    return { pct: Number(pct.toFixed(1)), status: canSkip >= 2 ? ('safe' as const) : ('watch' as const), canSkip, needToAttend: 0 };
  }
  const needToAttend = Math.max(1, Math.ceil((0.75 * total - attended) / 0.25));
  return { pct: Number(pct.toFixed(1)), status: 'support' as const, canSkip: 0, needToAttend };
}

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const rows = await db
      .select({
        courseId: courses.id,
        code: courses.code,
        title: courses.title,
        attendedClasses: enrollments.attendedClasses,
        totalClasses: enrollments.totalClasses,
        attendancePct: enrollments.attendancePct,
      })
      .from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .where(eq(enrollments.studentId, studentId))
      .orderBy(asc(courses.code));

    const recent = await db
      .select({
        id: attendanceRecords.id,
        courseCode: courses.code,
        courseTitle: courses.title,
        status: attendanceRecords.status,
        method: attendanceRecords.method,
        checkedInAt: attendanceRecords.checkedInAt,
      })
      .from(attendanceRecords)
      .innerJoin(courses, eq(attendanceRecords.courseId, courses.id))
      .where(eq(attendanceRecords.studentId, studentId))
      .orderBy(desc(attendanceRecords.checkedInAt))
      .limit(10);

    const activeSessions = await db
      .select({
        id: attendanceSessions.id,
        courseCode: courses.code,
        room: attendanceSessions.room,
        expiresAt: attendanceSessions.expiresAt,
      })
      .from(attendanceSessions)
      .innerJoin(courses, eq(attendanceSessions.courseId, courses.id))
      .where(eq(attendanceSessions.active, true))
      .orderBy(desc(attendanceSessions.createdAt))
      .limit(3);

    const totalAttended = rows.reduce((s, r) => s + r.attendedClasses, 0);
    const totalHeld = rows.reduce((s, r) => s + r.totalClasses, 0);
    const overall = computeThresholdBuffer(totalAttended, totalHeld);

    return res.json({
      overall,
      subjects: rows.map((r) => ({
        ...r,
        buffer: computeThresholdBuffer(r.attendedClasses, r.totalClasses),
      })),
      recentCheckIns: recent,
      activeSessionsCount: activeSessions.length,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load attendance summary.');
  }
});

router.get('/verify', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const rawToken = typeof req.query['token'] === 'string' ? req.query['token'] : '';
    if (!rawToken.trim()) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Provide a QR token or check-in link to verify.');
    }

    const verified = verifySignedQrToken(rawToken);
    if (verified.expired) {
      return sendError(res, 410, 'EXPIRED', 'This QR code has expired. Ask your instructor to rotate the QR.');
    }
    if (!verified.valid || !verified.sessionId) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid QR token signature.');
    }

    const rows = await db
      .select({
        id: attendanceSessions.id,
        courseCode: courses.code,
        courseTitle: courses.title,
        room: attendanceSessions.room,
        expiresAt: attendanceSessions.expiresAt,
        active: attendanceSessions.active,
      })
      .from(attendanceSessions)
      .innerJoin(courses, eq(attendanceSessions.courseId, courses.id))
      .where(eq(attendanceSessions.id, verified.sessionId))
      .limit(1);

    const sessionRow = rows[0];
    if (!sessionRow) {
      return sendError(res, 404, 'NOT_FOUND', 'No classroom session matches that QR code.');
    }
    if (!sessionRow.active || sessionRow.expiresAt.getTime() < Date.now()) {
      return sendError(res, 410, 'EXPIRED', 'This attendance session has expired. Ask your instructor to rotate the QR.');
    }

    const checkedInCount = (
      await db
        .select({ id: attendanceRecords.id })
        .from(attendanceRecords)
        .where(eq(attendanceRecords.sessionId, sessionRow.id))
    ).length;

    return res.json({
      valid: true,
      sessionId: sessionRow.id,
      courseCode: sessionRow.courseCode,
      courseTitle: sessionRow.courseTitle,
      room: sessionRow.room,
      expiresAt: sessionRow.expiresAt,
      checkedInCount,
      remainingSeconds: Math.max(0, Math.floor((sessionRow.expiresAt.getTime() - Date.now()) / 1000)),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to verify QR token.');
  }
});

const checkInSchema = z.object({
  token: z.string().trim().optional(),
  pinCode: z.string().trim().regex(/^\d{6}$/, 'PIN must be 6 digits.').optional(),
});

router.post('/check-in', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const parsed = checkInSchema.parse(req.body);
    if (!parsed.token && !parsed.pinCode) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Provide either a scanned QR token or a 6-digit PIN.');
    }

    let sessionRow:
      | { id: number; courseId: number; expiresAt: Date; active: boolean; room: string }
      | undefined;
    let method: 'qr' | 'pin' = 'pin';

    if (parsed.token) {
      method = 'qr';
      const verified = verifySignedQrToken(parsed.token);
      if (verified.expired) {
        return sendError(res, 410, 'EXPIRED', 'This QR code has expired. Please scan the latest code on the board.');
      }
      if (!verified.valid || !verified.sessionId) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid QR token signature.');
      }
      const rows = await db
        .select({
          id: attendanceSessions.id,
          courseId: attendanceSessions.courseId,
          expiresAt: attendanceSessions.expiresAt,
          active: attendanceSessions.active,
          room: attendanceSessions.room,
        })
        .from(attendanceSessions)
        .where(eq(attendanceSessions.id, verified.sessionId))
        .limit(1);
      sessionRow = rows[0];
    } else if (parsed.pinCode) {
      const rows = await db
        .select({
          id: attendanceSessions.id,
          courseId: attendanceSessions.courseId,
          expiresAt: attendanceSessions.expiresAt,
          active: attendanceSessions.active,
          room: attendanceSessions.room,
        })
        .from(attendanceSessions)
        .where(and(eq(attendanceSessions.pinCode, parsed.pinCode), eq(attendanceSessions.active, true)))
        .orderBy(desc(attendanceSessions.createdAt))
        .limit(1);
      sessionRow = rows[0];
    }

    if (!sessionRow) {
      return sendError(res, 404, 'NOT_FOUND', 'No active classroom session matches that code.');
    }
    if (!sessionRow.active || sessionRow.expiresAt.getTime() < Date.now()) {
      return sendError(res, 410, 'EXPIRED', 'This attendance session has expired. Ask your instructor to rotate the QR.');
    }

    const existing = await db
      .select({ id: attendanceRecords.id })
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.sessionId, sessionRow.id), eq(attendanceRecords.studentId, studentId)))
      .limit(1);

    if (existing[0]) {
      return sendError(res, 409, 'CONFLICT', 'You have already checked in for this session.');
    }

    const [record] = await db
      .insert(attendanceRecords)
      .values({
        sessionId: sessionRow.id,
        studentId,
        courseId: sessionRow.courseId,
        status: 'present',
        method,
      })
      .returning();

    // Update enrollment counter gently
    const enrRows = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.studentId, studentId), eq(enrollments.courseId, sessionRow.courseId)))
      .limit(1);

    if (enrRows[0]) {
      const nextAtt = enrRows[0].attendedClasses + 1;
      const nextTot = enrRows[0].totalClasses + 1;
      const nextPct = Number(((nextAtt / Math.max(1, nextTot)) * 100).toFixed(1));
      await db
        .update(enrollments)
        .set({ attendedClasses: nextAtt, totalClasses: nextTot, attendancePct: nextPct })
        .where(eq(enrollments.id, enrRows[0].id));

      const allEnr = await db
        .select({ att: enrollments.attendedClasses, tot: enrollments.totalClasses })
        .from(enrollments)
        .where(eq(enrollments.studentId, studentId));
      const sumA = allEnr.reduce((s, e) => s + e.att, 0);
      const sumT = allEnr.reduce((s, e) => s + e.tot, 0);
      if (sumT > 0) {
        await db
          .update(students)
          .set({ attendancePct: Number(((sumA / sumT) * 100).toFixed(1)) })
          .where(eq(students.id, studentId));
      }
    }

    const [courseInfo] = await db
      .select({ code: courses.code, title: courses.title })
      .from(courses)
      .where(eq(courses.id, sessionRow.courseId))
      .limit(1);

    return res.status(201).json({
      record,
      courseCode: courseInfo?.code ?? 'COURSE',
      courseTitle: courseInfo?.title ?? 'Classroom Session',
      room: sessionRow.room,
      method,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to record attendance check-in.');
  }
});

export default router;
