import { Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { courses, enrollments, faculty, marks, students, users } from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { resolveTargetStudentId } from '../../lib/studentScope.ts';

const router = Router();

router.get('/courses', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    }
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) {
      return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');
    }

    const [studentRow] = await db
      .select({ cgpa: students.cgpa, previousGpa: students.previousGpa, semester: students.semester })
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);

    const rows = await db
      .select({
        code: courses.code,
        title: courses.title,
        credits: courses.credits,
        semester: courses.semester,
        syllabusPct: courses.syllabusPct,
        isElective: courses.isElective,
        facultyName: users.fullName,
        internalScore: marks.internalScore,
        maxInternal: marks.maxInternal,
        quizAvg: marks.quizAvg,
        labScore: marks.labScore,
        gradeEstimate: marks.gradeEstimate,
        attendancePct: enrollments.attendancePct,
      })
      .from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .leftJoin(marks, eq(marks.enrollmentId, enrollments.id))
      .leftJoin(faculty, eq(courses.facultyId, faculty.id))
      .leftJoin(users, eq(faculty.userId, users.id))
      .where(eq(enrollments.studentId, studentId))
      .orderBy(asc(courses.code));

    const totalCredits = rows.reduce((sum, r) => sum + r.credits, 0);
    const coreCount = rows.filter((r) => !r.isElective).length;
    const electiveCount = rows.filter((r) => r.isElective).length;

    return res.json({
      cgpa: studentRow?.cgpa ?? 8.5,
      previousGpa: studentRow?.previousGpa ?? 8.35,
      semester: studentRow?.semester ?? 6,
      totalCredits,
      coreCount,
      electiveCount,
      items: rows.map((r) => ({
        code: r.code,
        title: r.title,
        credits: r.credits,
        semester: r.semester,
        facultyName: r.facultyName ?? 'Department Faculty',
        internalScore: r.internalScore ?? 0,
        maxInternal: r.maxInternal ?? 50,
        quizAvg: r.quizAvg ?? 0,
        labScore: r.labScore ?? 0,
        gradeEstimate: r.gradeEstimate ?? 'A',
        attendancePct: Number((r.attendancePct ?? 0).toFixed(1)),
        syllabusPct: r.syllabusPct,
        isElective: r.isElective,
        onTrack: (r.internalScore ?? 0) >= 39,
      })),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load academic overview.');
  }
});

export default router;
