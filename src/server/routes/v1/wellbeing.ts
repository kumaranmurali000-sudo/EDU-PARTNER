import { Router } from 'express';
import { z } from 'zod';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { moodCheckins } from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';

const router = Router();

// Strictly private to the signed-in student. Faculty and Admin cannot read personal mood reflections.
router.get('/checkins', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = req.appUser.studentId;
    if (!studentId) {
      return res.json({
        items: [],
        privacyNote: 'Mood check-ins are strictly private to student accounts and are never used in predictions.',
      });
    }

    const items = await db
      .select({
        id: moodCheckins.id,
        mood: moodCheckins.mood,
        energy: moodCheckins.energy,
        reflection: moodCheckins.reflection,
        studyHoursToday: moodCheckins.studyHoursToday,
        restHoursToday: moodCheckins.restHoursToday,
        createdAt: moodCheckins.createdAt,
      })
      .from(moodCheckins)
      .where(eq(moodCheckins.studentId, studentId))
      .orderBy(desc(moodCheckins.createdAt))
      .limit(20);

    return res.json({
      items,
      privacyNote: 'Mood check-ins are strictly private to you and are never used in academic predictions.',
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load wellbeing check-ins.');
  }
});

const checkinSchema = z.object({
  mood: z.enum(['calm', 'focused', 'tired', 'stressed', 'motivated']),
  energy: z.number().int().min(1).max(5).optional(),
  reflection: z.string().trim().max(500).optional(),
  studyHoursToday: z.number().min(0).max(18).optional(),
  restHoursToday: z.number().min(0).max(18).optional(),
});

router.post('/checkins', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = req.appUser.studentId;
    if (!studentId) {
      return sendError(
        res,
        403,
        'FORBIDDEN',
        'Mood check-ins are private to student accounts.',
      );
    }

    const parsed = checkinSchema.parse(req.body);
    const [created] = await db
      .insert(moodCheckins)
      .values({
        studentId,
        mood: parsed.mood,
        energy: parsed.energy ?? 4,
        reflection: parsed.reflection ?? '',
        studyHoursToday: parsed.studyHoursToday ?? 4.0,
        restHoursToday: parsed.restHoursToday ?? 7.5,
      })
      .returning();

    return res.status(201).json({
      checkin: created,
      privacyNote: 'Saved privately — never shared or used in ML predictions.',
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to save wellbeing check-in.');
  }
});

export default router;
