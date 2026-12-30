import { Router } from 'express';
import { z } from 'zod';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import {
  auditLogs,
  courses,
  departments,
  mockTests,
  roles,
  testAttempts,
  users,
} from '../../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { predictionEngine } from '../../ml/predictionEngine.ts';

const router = Router();

router.get('/overview', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const allUsers = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        status: users.status,
        role: roles.name,
        createdAt: users.createdAt,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .orderBy(desc(users.createdAt));

    const deptRows = await db.select().from(departments).orderBy(asc(departments.code));
    const pendingUsers = allUsers.filter((u) => u.status === 'pending');

    return res.json({
      totalUsers: allUsers.length,
      pendingApprovals: pendingUsers,
      departments: deptRows,
      modelSummary: predictionEngine.getSummary(),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load admin overview.');
  }
});

router.get('/fairness', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    return res.json(predictionEngine.getSummary());
  } catch (err) {
    return handleRouteError(res, err, 'Failed to run fairness check.');
  }
});

router.get('/users', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        status: users.status,
        role: roles.name,
        preferredLanguage: users.preferredLanguage,
        createdAt: users.createdAt,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .orderBy(asc(users.fullName));
    return res.json({ items: rows });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load users.');
  }
});

router.patch('/users/:id/approve', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const userId = Number(req.params['id']);
    if (!Number.isInteger(userId) || userId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid user id.');
    }

    const [updated] = await db
      .update(users)
      .set({ status: 'active', updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (!updated) return sendError(res, 404, 'NOT_FOUND', 'User not found.');

    await db.insert(auditLogs).values({
      actorUserId: req.appUser!.id,
      action: 'USER_APPROVED',
      entityType: 'user',
      entityId: String(userId),
      metadataJson: { email: updated.email },
    });

    return res.json({ user: updated });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to approve user.');
  }
});

const roleChangeSchema = z.object({
  role: z.enum(['student', 'faculty', 'admin']),
});

router.patch('/users/:id/role', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const userId = Number(req.params['id']);
    if (!Number.isInteger(userId) || userId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid user id.');
    }
    const { role } = roleChangeSchema.parse(req.body);
    const [roleRow] = await db.select().from(roles).where(eq(roles.name, role)).limit(1);
    if (!roleRow) return sendError(res, 404, 'NOT_FOUND', 'Role not found.');

    const [updated] = await db
      .update(users)
      .set({ roleId: roleRow.id, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (!updated) return sendError(res, 404, 'NOT_FOUND', 'User not found.');

    await db.insert(auditLogs).values({
      actorUserId: req.appUser!.id,
      action: 'USER_ROLE_UPDATED',
      entityType: 'user',
      entityId: String(userId),
      metadataJson: { newRole: role },
    });

    return res.json({ user: { ...updated, role } });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to update user role.');
  }
});

const deptSchema = z.object({
  code: z.string().trim().min(2).max(10).transform((s) => s.toUpperCase()),
  name: z.string().trim().min(3).max(120),
  hodName: z.string().trim().min(3).max(100),
  adoptionPct: z.number().int().min(0).max(100).optional(),
});

router.get('/departments', requireAuth, requireRole('admin', 'faculty'), async (_req, res) => {
  try {
    const items = await db.select().from(departments).orderBy(asc(departments.code));
    return res.json({ items });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load departments.');
  }
});

router.post('/departments', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const parsed = deptSchema.parse(req.body);
    const inserted = await db
      .insert(departments)
      .values({
        code: parsed.code,
        name: parsed.name,
        hodName: parsed.hodName,
        adoptionPct: parsed.adoptionPct ?? 0,
      })
      .onConflictDoNothing({ target: departments.code })
      .returning();

    if (!inserted[0]) {
      return sendError(res, 409, 'CONFLICT', `Department ${parsed.code} already exists.`);
    }

    await db.insert(auditLogs).values({
      actorUserId: req.appUser!.id,
      action: 'DEPARTMENT_CREATED',
      entityType: 'department',
      entityId: String(inserted[0].id),
      metadataJson: { code: inserted[0].code },
    });

    return res.status(201).json({ department: inserted[0] });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to create department.');
  }
});

router.get('/mock-analytics', requireAuth, requireRole('admin', 'faculty'), async (_req, res) => {
  try {
    const attempts = await db
      .select({
        id: testAttempts.id,
        testTitle: mockTests.title,
        courseCode: courses.code,
        score: testAttempts.score,
        maxScore: testAttempts.maxScore,
        accuracyPct: testAttempts.accuracyPct,
        topicBreakdownJson: testAttempts.topicBreakdownJson,
      })
      .from(testAttempts)
      .innerJoin(mockTests, eq(testAttempts.mockTestId, mockTests.id))
      .innerJoin(courses, eq(mockTests.courseId, courses.id))
      .orderBy(desc(testAttempts.submittedAt));

    const topicTotals = new Map<string, { correct: number; total: number }>();
    for (const a of attempts) {
      for (const tb of a.topicBreakdownJson) {
        const prev = topicTotals.get(tb.topic) ?? { correct: 0, total: 0 };
        topicTotals.set(tb.topic, {
          correct: prev.correct + tb.correct,
          total: prev.total + tb.total,
        });
      }
    }

    const avgAccuracy =
      attempts.length > 0
        ? Number((attempts.reduce((s, a) => s + a.accuracyPct, 0) / attempts.length).toFixed(1))
        : 0;

    return res.json({
      totalAttempts: attempts.length,
      avgAccuracyPct: avgAccuracy,
      byTopic: Array.from(topicTotals.entries()).map(([topic, stat]) => ({
        topic,
        accuracyPct: Math.round((stat.correct / Math.max(1, stat.total)) * 100),
        questionsAnswered: stat.total,
      })),
      recentAttempts: attempts.slice(0, 10),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load mock test analytics.');
  }
});

router.get('/audit-logs', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const items = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        metadataJson: auditLogs.metadataJson,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(30);
    return res.json({ items });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load audit logs.');
  }
});

export default router;
