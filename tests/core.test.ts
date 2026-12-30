import test from 'node:test';
import assert from 'node:assert/strict';
import { predictionEngine } from '../src/server/ml/predictionEngine.ts';
import {
  createSignedQrToken,
  verifySignedQrToken,
  computeThresholdBuffer,
} from '../src/server/routes/v1/attendance.ts';

test('predictionEngine reports bounded synthetic MAE/R2 and fairness parity', () => {
  const summary = predictionEngine.getSummary();
  assert.equal(summary.sampleCount, 200);
  assert.ok(summary.linearBaseline.mae > 0 && summary.linearBaseline.mae < 1.5, 'Linear MAE in sensible range');
  assert.ok(summary.randomForest.mae > 0 && summary.randomForest.mae < 1.5, 'RF MAE in sensible range');
  assert.ok(summary.randomForest.r2 > 0.5 && summary.randomForest.r2 <= 1.0, 'RF R2 above 0.5');
  assert.ok(summary.fairness.maeGap < 0.25, 'Fairness MAE gap stays balanced');
});

test('predictionEngine increases predicted GPA when academic inputs improve', () => {
  const lower = predictionEngine.predict({
    attendancePct: 68,
    internalPct: 62,
    quizAvg: 60,
    previousGpa: 6.5,
  });
  const higher = predictionEngine.predict({
    attendancePct: 94,
    internalPct: 92,
    quizAvg: 90,
    previousGpa: 9.1,
  });
  assert.ok(higher.predictedGpa > lower.predictedGpa, 'Higher inputs yield higher GPA forecast');
  assert.ok(higher.disclaimer.includes('Estimate, not a guarantee'));
  assert.ok(higher.rangeLow <= higher.predictedGpa && higher.predictedGpa <= higher.rangeHigh);
});

test('signed QR token verifies authentic tokens and rejects tampered or expired tokens', () => {
  const { token } = createSignedQrToken(42, 60);
  const ok = verifySignedQrToken(token);
  assert.equal(ok.valid, true);
  assert.equal(ok.sessionId, 42);

  const tampered = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;
  const bad = verifySignedQrToken(tampered);
  assert.equal(bad.valid, false);

  const expired = createSignedQrToken(42, -5);
  const expCheck = verifySignedQrToken(expired.token);
  assert.equal(expCheck.valid, false);
  assert.equal(expCheck.expired, true);
});

test('computeThresholdBuffer calculates exact 75% skip/attend buffer', () => {
  const safe = computeThresholdBuffer(28, 32); // 87.5%
  assert.equal(safe.status, 'safe');
  assert.equal(safe.canSkip, 5);
  assert.equal(safe.needToAttend, 0);

  const support = computeThresholdBuffer(22, 30); // 73.3%
  assert.equal(support.status, 'support');
  assert.equal(support.canSkip, 0);
  assert.equal(support.needToAttend, 2);
});
