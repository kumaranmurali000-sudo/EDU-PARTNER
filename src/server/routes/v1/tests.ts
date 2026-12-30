import { Router } from 'express';
import { z } from 'zod';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../../../db/index.ts';
import { answers, courses, mockTests, questions, testAttempts } from '../../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../../middleware/auth.ts';
import { handleRouteError, sendError } from '../../../lib/errors.ts';
import { resolveTargetStudentId } from '../../lib/studentScope.ts';

const router = Router();

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);

    const tests = await db
      .select({
        id: mockTests.id,
        title: mockTests.title,
        topic: mockTests.topic,
        durationMins: mockTests.durationMins,
        totalMarks: mockTests.totalMarks,
        difficulty: mockTests.difficulty,
        courseCode: courses.code,
        courseTitle: courses.title,
      })
      .from(mockTests)
      .innerJoin(courses, eq(mockTests.courseId, courses.id))
      .orderBy(asc(mockTests.id));

    const allQuestions = await db
      .select({ id: questions.id, mockTestId: questions.mockTestId })
      .from(questions);

    const attempts = studentId
      ? await db
          .select()
          .from(testAttempts)
          .where(eq(testAttempts.studentId, studentId))
          .orderBy(desc(testAttempts.submittedAt))
      : [];

    return res.json({
      items: tests.map((t) => {
        const qCount = allQuestions.filter((q) => q.mockTestId === t.id).length;
        const latest = attempts.find((a) => a.mockTestId === t.id) ?? null;
        return {
          ...t,
          questionCount: qCount,
          latestAttempt: latest,
        };
      }),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load mock tests.');
  }
});

router.get('/results/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const rows = await db
      .select({
        id: testAttempts.id,
        mockTestId: testAttempts.mockTestId,
        testTitle: mockTests.title,
        courseCode: courses.code,
        score: testAttempts.score,
        maxScore: testAttempts.maxScore,
        accuracyPct: testAttempts.accuracyPct,
        timeTakenSec: testAttempts.timeTakenSec,
        topicBreakdownJson: testAttempts.topicBreakdownJson,
        submittedAt: testAttempts.submittedAt,
      })
      .from(testAttempts)
      .innerJoin(mockTests, eq(testAttempts.mockTestId, mockTests.id))
      .innerJoin(courses, eq(mockTests.courseId, courses.id))
      .where(eq(testAttempts.studentId, studentId))
      .orderBy(desc(testAttempts.submittedAt));

    const latestAttempt = rows[0] ?? null;
    let review: Array<{
      questionId: number;
      topic: string;
      prompt: string;
      options: string[];
      selectedIndex: number;
      correctIndex: number;
      isCorrect: boolean;
      explanation: string;
    }> = [];

    if (latestAttempt) {
      const ansRows = await db
        .select({
          questionId: questions.id,
          topic: questions.topic,
          prompt: questions.prompt,
          options: questions.optionsJson,
          selectedIndex: answers.selectedIndex,
          correctIndex: questions.correctIndex,
          isCorrect: answers.isCorrect,
          explanation: questions.explanation,
        })
        .from(answers)
        .innerJoin(questions, eq(answers.questionId, questions.id))
        .where(eq(answers.attemptId, latestAttempt.id));
      review = ansRows;
    }

    return res.json({ attempts: rows, latestReview: review });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load test results.');
  }
});

router.get('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid test id.');
    }

    const [test] = await db
      .select({
        id: mockTests.id,
        title: mockTests.title,
        topic: mockTests.topic,
        durationMins: mockTests.durationMins,
        totalMarks: mockTests.totalMarks,
        courseCode: courses.code,
      })
      .from(mockTests)
      .innerJoin(courses, eq(mockTests.courseId, courses.id))
      .where(eq(mockTests.id, id))
      .limit(1);

    if (!test) return sendError(res, 404, 'NOT_FOUND', 'Mock test not found.');

    // Omit correctIndex and explanation prior to submission
    const qs = await db
      .select({
        id: questions.id,
        topic: questions.topic,
        prompt: questions.prompt,
        options: questions.optionsJson,
        marks: questions.marks,
      })
      .from(questions)
      .where(eq(questions.mockTestId, id))
      .orderBy(asc(questions.id));

    return res.json({ test, questions: qs });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load mock test questions.');
  }
});

const submitSchema = z.object({
  timeTakenSec: z.number().int().min(1).max(14400),
  responses: z.array(
    z.object({
      questionId: z.number().int().positive(),
      selectedIndex: z.number().int().min(0).max(5),
    }),
  ),
});

router.post('/:id/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.appUser) return sendError(res, 401, 'UNAUTHORIZED', 'Please sign in to continue.');
    const studentId = await resolveTargetStudentId(req.appUser, req.query['studentId']);
    if (!studentId) return sendError(res, 404, 'NOT_FOUND', 'Student profile not found.');

    const mockTestId = Number(req.params['id']);
    if (!Number.isInteger(mockTestId) || mockTestId <= 0) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Invalid test id.');
    }

    const parsed = submitSchema.parse(req.body);
    const qs = await db
      .select()
      .from(questions)
      .where(eq(questions.mockTestId, mockTestId))
      .orderBy(asc(questions.id));

    if (qs.length === 0) return sendError(res, 404, 'NOT_FOUND', 'No questions found for this test.');

    const responseMap = new Map(parsed.responses.map((r) => [r.questionId, r.selectedIndex]));
    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    const topicStats = new Map<string, { correct: number; total: number }>();

    const graded = qs.map((q) => {
      const selected = responseMap.get(q.id) ?? -1;
      const isCorrect = selected === q.correctIndex;
      maxScore += q.marks;
      if (isCorrect) {
        score += q.marks;
        correctCount += 1;
      }
      const prev = topicStats.get(q.topic) ?? { correct: 0, total: 0 };
      topicStats.set(q.topic, {
        correct: prev.correct + (isCorrect ? 1 : 0),
        total: prev.total + 1,
      });
      return {
        questionId: q.id,
        topic: q.topic,
        prompt: q.prompt,
        options: q.optionsJson,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const accuracyPct = Number(((correctCount / qs.length) * 100).toFixed(1));
    const topicBreakdownJson = Array.from(topicStats.entries()).map(([topic, stat]) => ({
      topic,
      correct: stat.correct,
      total: stat.total,
      pct: Math.round((stat.correct / Math.max(1, stat.total)) * 100),
    }));

    const [attempt] = await db
      .insert(testAttempts)
      .values({
        mockTestId,
        studentId,
        score,
        maxScore,
        accuracyPct,
        timeTakenSec: parsed.timeTakenSec,
        topicBreakdownJson,
      })
      .returning();

    for (const g of graded) {
      await db.insert(answers).values({
        attemptId: attempt.id,
        questionId: g.questionId,
        selectedIndex: g.selectedIndex >= 0 ? g.selectedIndex : 0,
        isCorrect: g.isCorrect,
      });
    }

    return res.status(201).json({
      attempt,
      review: graded,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to submit mock test.');
  }
});

export default router;
