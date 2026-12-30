import { Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { applications, drives, resumes, students } from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { resolveTargetStudentId } from '../../lib/studentScope.ts';

const router = Router();

function computeMatchScore(studentSkills: string[], requiredSkills: string[], cgpa: number, minCgpa: number): number {
  const lowerStudent = new Set(studentSkills.map((s) => s.toLowerCase()));
  const matched = requiredSkills.filter((req) =>
    Array.from(lowerStudent).some((s) => s.includes(req.toLowerCase()) || req.toLowerCase().includes(s)),
  ).length;
  const skillRatio = requiredSkills.length > 0 ? matched / requiredSkills.length : 0.7;
  const gpaBonus = cgpa >= minCgpa ? 15 : -10;
  return Math.max(42, Math.min(98, Math.round(52 + skillRatio * 34 + gpaBonus)));
}

router.get('/drives', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const [student] = await db
      .select({ cgpa: students.cgpa })
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);
    const [resume] = await db
      .select({ skillsJson: resumes.skillsJson, atsScore: resumes.atsScore })
      .from(resumes)
      .where(eq(resumes.studentId, studentId))
      .limit(1);

    const driveRows = await db.select().from(drives).orderBy(asc(drives.driveDate));
    const appRows = await db
      .select()
      .from(applications)
      .where(eq(applications.studentId, studentId));

    const appliedMap = new Map(appRows.map((a) => [a.driveId, a]));
    const studentSkills = resume?.skillsJson ?? [];
    const cgpa = student?.cgpa ?? 8.5;

    return res.json({
      studentCgpa: cgpa,
      resumeAtsScore: resume?.atsScore ?? 82,
      studentSkills,
      items: driveRows.map((d) => {
        const eligible = cgpa >= d.minCgpa;
        const matchScore = computeMatchScore(studentSkills, d.requiredSkillsJson, cgpa, d.minCgpa);
        const app = appliedMap.get(d.id);
        return {
          ...d,
          eligible,
          matchScore,
          applied: Boolean(app),
          applicationStatus: app?.status ?? null,
          appliedAt: app?.appliedAt ?? null,
        };
      }),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load placement drives.');
  }
});

router.post('/drives/:id/apply', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const driveId = Number(req.params['id']);
    if (!Number.isInteger(driveId) || driveId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid drive id.');
    }

    const [drive] = await db.select().from(drives).where(eq(drives.id, driveId)).limit(1);
    if (!drive) return sendError(res, 404, 'NOT_FOUND', 'Placement drive not found.');

    const [student] = await db
      .select({ cgpa: students.cgpa })
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);
    const [resume] = await db
      .select({ skillsJson: resumes.skillsJson })
      .from(resumes)
      .where(eq(resumes.studentId, studentId))
      .limit(1);

    const cgpa = student?.cgpa ?? 0;
    if (cgpa < drive.minCgpa) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        `This drive requires a minimum CGPA of ${drive.minCgpa}.`,
      );
    }

    const matchScore = computeMatchScore(resume?.skillsJson ?? [], drive.requiredSkillsJson, cgpa, drive.minCgpa);
    const inserted = await db
      .insert(applications)
      .values({ driveId, studentId, matchScore, status: 'applied' })
      .onConflictDoNothing()
      .returning();

    if (!inserted[0]) {
      return sendError(res, 409, 'CONFLICT', 'You have already applied to this campus drive.');
    }
    return res.status(201).json({ application: inserted[0] });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to submit drive application.');
  }
});

export default router;
