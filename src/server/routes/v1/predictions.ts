import { Router } from 'express';
import { z } from 'zod';
import { asc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { courses, enrollments, marks, predictions, students } from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { resolveTargetStudentId } from '../../lib/studentScope.ts';
import { predictionEngine } from '../../ml/predictionEngine.ts';

const router = Router();

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const [student] = await db
      .select({
        id: students.id,
        cgpa: students.cgpa,
        previousGpa: students.previousGpa,
        attendancePct: students.attendancePct,
      })
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);
    if (!student) return sendError(res, 404, 'NOT_FOUND', 'Student not found.');

    // Fetch ONLY academic signals — mood_checkins are NEVER queried here
    const academicRows = await db
      .select({
        code: courses.code,
        title: courses.title,
        attendancePct: enrollments.attendancePct,
        internalScore: marks.internalScore,
        maxInternal: marks.maxInternal,
        quizAvg: marks.quizAvg,
      })
      .from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .leftJoin(marks, eq(marks.enrollmentId, enrollments.id))
      .where(eq(enrollments.studentId, studentId))
      .orderBy(asc(courses.code));

    const internalPct =
      academicRows.length > 0
        ? academicRows.reduce(
            (s, r) => s + ((r.internalScore ?? 40) / Math.max(1, r.maxInternal ?? 50)) * 100,
            0,
          ) / academicRows.length
        : 80;
    const quizAvg =
      academicRows.length > 0
        ? academicRows.reduce((s, r) => s + (r.quizAvg ?? 82), 0) / academicRows.length
        : 82;

    const currentFeatures = {
      attendancePct: Number(student.attendancePct.toFixed(1)),
      internalPct: Number(internalPct.toFixed(1)),
      quizAvg: Number(quizAvg.toFixed(1)),
      previousGpa: Number(student.previousGpa.toFixed(2)),
    };

    const result = predictionEngine.predict(currentFeatures);
    const subjectForecast = academicRows.map((r) => {
      const iPct = ((r.internalScore ?? 40) / Math.max(1, r.maxInternal ?? 50)) * 100;
      const projected = Math.round(Math.min(99, iPct * 0.55 + (r.quizAvg ?? 80) * 0.3 + r.attendancePct * 0.15));
      const predictedGrade =
        projected >= 90 ? 'O' : projected >= 82 ? 'A+' : projected >= 74 ? 'A' : projected >= 66 ? 'B+' : 'B';
      return { code: r.code, title: r.title, predictedGrade, score: projected };
    });

    return res.json({
      features: currentFeatures,
      prediction: result,
      subjectForecast,
      modelSummary: predictionEngine.getSummary(),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to generate performance prediction.');
  }
});

const whatIfSchema = z.object({
  attendancePct: z.number().min(40).max(100),
  internalPct: z.number().min(30).max(100),
  quizAvg: z.number().min(30).max(100),
  previousGpa: z.number().min(4).max(10),
  save: z.boolean().optional(),
});

router.post('/what-if', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const parsed = whatIfSchema.parse(req.body);
    const result = predictionEngine.predict(parsed);

    if (parsed.save) {
      const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
      if (studentId) {
        await db.insert(predictions).values({
          studentId,
          modelVersion: result.modelVersion,
          predictedGpa: result.predictedGpa,
          rangeLow: result.rangeLow,
          rangeHigh: result.rangeHigh,
          confidencePct: result.confidencePct,
          modelMae: result.modelMae,
          modelR2: result.modelR2,
          factorsJson: result.factors,
          subjectForecastJson: [],
          isWhatIf: true,
        });
      }
    }

    return res.json({ prediction: result });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to simulate prediction.');
  }
});

export default router;
