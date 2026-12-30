import { Router } from 'express';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { resumes, resumeVersions } from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { resolveTargetStudentId } from '../../lib/studentScope.ts';

const router = Router();

function computeAtsScore(input: {
  summary: string;
  skills: string[];
  projects: Array<{ title: string; stack: string; impact: string }>;
  githubUrl?: string;
}): number {
  let score = 52;
  if (input.summary.trim().length >= 80) score += 12;
  if (input.skills.length >= 4) score += Math.min(16, input.skills.length * 2.5);
  if (input.projects.length >= 1) score += Math.min(14, input.projects.length * 7);
  if (input.githubUrl && input.githubUrl.startsWith('http')) score += 6;
  return Math.min(98, Math.round(score));
}

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const [resume] = await db
      .select()
      .from(resumes)
      .where(eq(resumes.studentId, studentId))
      .limit(1);

    if (!resume) return sendError(res, 404, 'NOT_FOUND', 'Resume not initialized yet.');
    const versions = await db
      .select()
      .from(resumeVersions)
      .where(eq(resumeVersions.resumeId, resume.id))
      .orderBy(desc(resumeVersions.versionNumber));

    return res.json({ resume, versions });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load resume.');
  }
});

const saveResumeSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  headline: z.string().trim().max(160),
  email: z.string().trim().email(),
  phone: z.string().trim().max(40),
  githubUrl: z.string().trim().max(200).optional(),
  linkedinUrl: z.string().trim().max(200).optional(),
  targetRole: z.string().trim().min(2).max(120),
  summary: z.string().trim().max(1200),
  skillsJson: z.array(z.string().trim().min(1).max(60)).max(30),
  projectsJson: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        stack: z.string().trim().max(160),
        impact: z.string().trim().max(400),
      }),
    )
    .max(10),
});

router.put('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const parsed = saveResumeSchema.parse(req.body);
    const atsScore = computeAtsScore({
      summary: parsed.summary,
      skills: parsed.skillsJson,
      projects: parsed.projectsJson,
      githubUrl: parsed.githubUrl,
    });

    const [updated] = await db
      .update(resumes)
      .set({
        fullName: parsed.fullName,
        headline: parsed.headline,
        email: parsed.email,
        phone: parsed.phone,
        githubUrl: parsed.githubUrl ?? '',
        linkedinUrl: parsed.linkedinUrl ?? '',
        targetRole: parsed.targetRole,
        summary: parsed.summary,
        skillsJson: parsed.skillsJson,
        projectsJson: parsed.projectsJson,
        atsScore,
        updatedAt: new Date(),
      })
      .where(eq(resumes.studentId, studentId))
      .returning();

    if (!updated) return sendError(res, 404, 'NOT_FOUND', 'Resume record not found.');
    return res.json({ resume: updated });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to save resume.');
  }
});

const checkpointSchema = z.object({
  label: z.string().trim().min(2).max(100),
  note: z.string().trim().max(240).optional(),
});

router.post('/versions', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const parsed = checkpointSchema.parse(req.body);
    const [resume] = await db
      .select()
      .from(resumes)
      .where(eq(resumes.studentId, studentId))
      .limit(1);
    if (!resume) return sendError(res, 404, 'NOT_FOUND', 'Resume not found.');

    const prior = await db
      .select({ versionNumber: resumeVersions.versionNumber })
      .from(resumeVersions)
      .where(eq(resumeVersions.resumeId, resume.id))
      .orderBy(desc(resumeVersions.versionNumber))
      .limit(1);
    const nextVersion = (prior[0]?.versionNumber ?? 0) + 1;

    const [created] = await db
      .insert(resumeVersions)
      .values({
        resumeId: resume.id,
        versionNumber: nextVersion,
        label: parsed.label,
        note: parsed.note ?? 'Saved checkpoint',
        snapshotJson: {
          fullName: resume.fullName,
          targetRole: resume.targetRole,
          summary: resume.summary,
          skillsJson: resume.skillsJson,
          projectsJson: resume.projectsJson,
          atsScore: resume.atsScore,
        },
      })
      .returning();

    return res.status(201).json({ version: created });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to save resume version.');
  }
});

router.post('/versions/:versionId/restore', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const versionId = Number(req.params['versionId']);
    if (!Number.isInteger(versionId) || versionId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid version id.');
    }

    const [resume] = await db
      .select()
      .from(resumes)
      .where(eq(resumes.studentId, studentId))
      .limit(1);
    if (!resume) return sendError(res, 404, 'NOT_FOUND', 'Resume not found.');

    const [version] = await db
      .select()
      .from(resumeVersions)
      .where(and(eq(resumeVersions.id, versionId), eq(resumeVersions.resumeId, resume.id)))
      .limit(1);
    if (!version) return sendError(res, 404, 'NOT_FOUND', 'Version not found.');

    const snap = version.snapshotJson;
    const [restored] = await db
      .update(resumes)
      .set({
        ...(typeof snap['summary'] === 'string' ? { summary: snap['summary'] } : {}),
        ...(typeof snap['targetRole'] === 'string' ? { targetRole: snap['targetRole'] } : {}),
        ...(Array.isArray(snap['skillsJson']) ? { skillsJson: snap['skillsJson'] as string[] } : {}),
        ...(Array.isArray(snap['projectsJson'])
          ? { projectsJson: snap['projectsJson'] as Array<{ title: string; stack: string; impact: string }> }
          : {}),
        ...(typeof snap['atsScore'] === 'number' ? { atsScore: snap['atsScore'] } : {}),
        updatedAt: new Date(),
      })
      .where(eq(resumes.id, resume.id))
      .returning();

    return res.json({ resume: restored, restoredFromVersion: version.versionNumber });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to restore resume version.');
  }
});

export default router;
