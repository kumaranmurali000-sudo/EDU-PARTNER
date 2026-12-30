import { Router } from 'express';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { updateUserLanguage } from '../../../db/users.ts';
import { db } from '../../../db/index.ts';
import { auditLogs, roles, users } from '../../../db/schema.ts';

const router = Router();

const preferencesSchema = z.object({
  preferredLanguage: z.enum(['en', 'ta']),
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    }
    return res.json({ user: req.appUser });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load profile.');
  }
});

router.patch('/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    }
    const parsed = preferencesSchema.parse(req.body);
    await updateUserLanguage(req.appUser.id, parsed.preferredLanguage);
    return res.json({
      user: { ...req.appUser, preferredLanguage: parsed.preferredLanguage },
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to save preferences.');
  }
});

router.post('/logout-audit', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (req.appUser) {
      await db.insert(auditLogs).values({
        actorUserId: req.appUser.id,
        action: 'USER_SIGN_OUT',
        entityType: 'user',
        entityId: String(req.appUser.id),
        metadataJson: { email: req.appUser.email },
      });
    }
    return res.json({ ok: true });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to record sign-out.');
  }
});

// List available roles metadata (authenticated)
router.get('/roles', requireAuth, async (_req, res) => {
  try {
    const rows = await db
      .select({ id: roles.id, name: roles.name, description: roles.description })
      .from(roles);
    return res.json({ items: rows });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load roles.');
  }
});

// Basic profile update (self-only)
const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  preferredLanguage: z.enum(['en', 'ta']).optional(),
});

router.patch('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) {
      return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    }
    const { fullName, preferredLanguage } = profileSchema.parse(req.body);
    const nextLanguage = preferredLanguage ?? req.appUser.preferredLanguage;
    await db
      .update(users)
      .set({
        fullName,
        ...(preferredLanguage ? { preferredLanguage } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.appUser.id));
    return res.json({
      user: { ...req.appUser, fullName, preferredLanguage: nextLanguage },
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to update profile.');
  }
});

export default router;
