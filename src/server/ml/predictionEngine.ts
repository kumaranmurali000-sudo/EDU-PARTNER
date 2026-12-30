// Synthetic dataset regression & fairness engine for Edu Partner.
// Clearly labelled as trained on synthetic academic data; mood/wellbeing data is NEVER used.

export interface PredictionFeatures {
  attendancePct: number; // 0..100
  internalPct: number; // 0..100
  quizAvg: number; // 0..100
  previousGpa: number; // 0..10
}

export interface SyntheticRow extends PredictionFeatures {
  cohortGroup: 'Group A' | 'Group B';
  targetGpa: number;
}

export interface ModelMetrics {
  mae: number;
  r2: number;
}

export interface TrainedModelSummary {
  modelVersion: string;
  datasetLabel: string;
  sampleCount: number;
  linearBaseline: ModelMetrics;
  randomForest: ModelMetrics;
  fairness: {
    groupA: { count: number; mae: number; meanBias: number };
    groupB: { count: number; mae: number; meanBias: number };
    maeGap: number;
    status: 'Balanced' | 'Review Recommended';
    note: string;
  };
}

// Deterministic PRNG (Mulberry32) so training metrics stay reproducible across restarts
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSyntheticDataset(count = 200): SyntheticRow[] {
  const rand = mulberry32(202603);
  const rows: SyntheticRow[] = [];
  for (let i = 0; i < count; i++) {
    const cohortGroup: 'Group A' | 'Group B' = i % 2 === 0 ? 'Group A' : 'Group B';
    const attendancePct = Math.round(58 + rand() * 41);
    const internalPct = Math.round(52 + rand() * 46);
    const quizAvg = Math.round(48 + rand() * 50);
    const previousGpa = Number((5.8 + rand() * 3.8).toFixed(2));
    const noise = (rand() - 0.5) * 0.42;

    // Ground truth synthetic relationship (no group bias, no mood features)
    const raw =
      previousGpa * 0.44 +
      (internalPct / 10) * 0.28 +
      (quizAvg / 10) * 0.16 +
      (attendancePct / 10) * 0.12 +
      noise;
    const targetGpa = Number(Math.min(9.95, Math.max(4.5, raw)).toFixed(2));
    rows.push({ attendancePct, internalPct, quizAvg, previousGpa, cohortGroup, targetGpa });
  }
  return rows;
}

// Simple OLS Linear Regression solved by Gaussian elimination
function fitLinearRegression(rows: SyntheticRow[]): number[] {
  // Design matrix [1, att, int, quiz, prevGpa]
  const n = 5;
  const xtx = Array.from({ length: n }, () => Array(n).fill(0) as number[]);
  const xty = Array(n).fill(0) as number[];

  for (const r of rows) {
    const x = [1, r.attendancePct / 100, r.internalPct / 100, r.quizAvg / 100, r.previousGpa / 10];
    for (let i = 0; i < n; i++) {
      xty[i] += x[i] * r.targetGpa;
      for (let j = 0; j < n; j++) {
        xtx[i][j] += x[i] * x[j];
      }
    }
  }
  // Tiny ridge term for numerical stability
  for (let i = 0; i < n; i++) xtx[i][i] += 1e-4;

  // Augmented matrix
  const aug = xtx.map((row, i) => [...row, xty[i]]);
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(aug[r][i]) > Math.abs(aug[pivot][i])) pivot = r;
    }
    [aug[i], aug[pivot]] = [aug[pivot], aug[i]];
    const div = aug[i][i] || 1;
    for (let j = i; j <= n; j++) aug[i][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = aug[r][i];
      for (let j = i; j <= n; j++) aug[r][j] -= factor * aug[i][j];
    }
  }
  return aug.map((row) => row[n]);
}

function predictLinear(weights: number[], f: PredictionFeatures): number {
  const pred =
    weights[0] +
    weights[1] * (f.attendancePct / 100) +
    weights[2] * (f.internalPct / 100) +
    weights[3] * (f.quizAvg / 100) +
    weights[4] * (f.previousGpa / 10);
  return Math.min(10, Math.max(0, pred));
}

// Lightweight Decision Tree Regressor for Random Forest ensemble
interface TreeNode {
  featureIdx?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
  value?: number;
}

function featureVec(f: PredictionFeatures): number[] {
  return [f.attendancePct, f.internalPct, f.quizAvg, f.previousGpa];
}

function variance(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
}

function buildTree(
  rows: SyntheticRow[],
  depth: number,
  maxDepth: number,
  rand: () => number,
): TreeNode {
  const meanVal = rows.reduce((s, r) => s + r.targetGpa, 0) / Math.max(1, rows.length);
  if (depth >= maxDepth || rows.length <= 8) {
    return { value: meanVal };
  }

  let bestFeature = -1;
  let bestThreshold = 0;
  let bestScore = Infinity;
  let bestLeft: SyntheticRow[] = [];
  let bestRight: SyntheticRow[] = [];

  // Sample 3 of 4 features per split (classic Random Forest feature subsampling)
  const candidateFeatures = [0, 1, 2, 3].filter(() => rand() > 0.2);
  if (candidateFeatures.length === 0) candidateFeatures.push(1, 3);

  for (const fi of candidateFeatures) {
    const vals = rows.map((r) => featureVec(r)[fi]).sort((a, b) => a - b);
    const step = Math.max(1, Math.floor(vals.length / 6));
    for (let idx = step; idx < vals.length - 1; idx += step) {
      const th = vals[idx];
      const left: SyntheticRow[] = [];
      const right: SyntheticRow[] = [];
      for (const r of rows) {
        if (featureVec(r)[fi] <= th) left.push(r);
        else right.push(r);
      }
      if (left.length < 3 || right.length < 3) continue;
      const score =
        left.length * variance(left.map((r) => r.targetGpa)) +
        right.length * variance(right.map((r) => r.targetGpa));
      if (score < bestScore) {
        bestScore = score;
        bestFeature = fi;
        bestThreshold = th;
        bestLeft = left;
        bestRight = right;
      }
    }
  }

  if (bestFeature === -1) return { value: meanVal };
  return {
    featureIdx: bestFeature,
    threshold: bestThreshold,
    left: buildTree(bestLeft, depth + 1, maxDepth, rand),
    right: buildTree(bestRight, depth + 1, maxDepth, rand),
  };
}

function predictTree(node: TreeNode, vec: number[]): number {
  if (node.value !== undefined) return node.value;
  if (vec[node.featureIdx ?? 0] <= (node.threshold ?? 0)) {
    return predictTree(node.left!, vec);
  }
  return predictTree(node.right!, vec);
}

function computeMetrics(actual: number[], predicted: number[]): ModelMetrics {
  const n = actual.length;
  const mae = actual.reduce((s, y, i) => s + Math.abs(y - predicted[i]), 0) / Math.max(1, n);
  const meanY = actual.reduce((s, y) => s + y, 0) / Math.max(1, n);
  const ssTot = actual.reduce((s, y) => s + (y - meanY) ** 2, 0);
  const ssRes = actual.reduce((s, y, i) => s + (y - predicted[i]) ** 2, 0);
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0;
  return {
    mae: Number(mae.toFixed(3)),
    r2: Number(r2.toFixed(3)),
  };
}

class PredictionEngine {
  readonly modelVersion = 'rf-ensemble-v1.2-synthetic';
  readonly datasetLabel = 'Synthetic Campus Dataset (n=200, no mood/wellbeing features)';
  private linearWeights: number[];
  private forest: TreeNode[];
  private summary: TrainedModelSummary;

  constructor() {
    const dataset = generateSyntheticDataset(200);
    const splitIdx = Math.floor(dataset.length * 0.75);
    const train = dataset.slice(0, splitIdx);
    const test = dataset.slice(splitIdx);

    this.linearWeights = fitLinearRegression(train);

    const rand = mulberry32(99117);
    this.forest = [];
    const numTrees = 18;
    for (let t = 0; t < numTrees; t++) {
      const bootstrap: SyntheticRow[] = [];
      for (let i = 0; i < train.length; i++) {
        bootstrap.push(train[Math.floor(rand() * train.length)]);
      }
      this.forest.push(buildTree(bootstrap, 0, 5, rand));
    }

    const actuals = test.map((r) => r.targetGpa);
    const linPreds = test.map((r) => predictLinear(this.linearWeights, r));
    const rfPreds = test.map((r) => this.predictRaw(r).mean);

    const linMetrics = computeMetrics(actuals, linPreds);
    const rfMetrics = computeMetrics(actuals, rfPreds);

    const groupARows = test.filter((r) => r.cohortGroup === 'Group A');
    const groupBRows = test.filter((r) => r.cohortGroup === 'Group B');
    const groupStats = (rows: SyntheticRow[]) => {
      const errs = rows.map((r) => this.predictRaw(r).mean - r.targetGpa);
      const mae = errs.reduce((s, e) => s + Math.abs(e), 0) / Math.max(1, errs.length);
      const meanBias = errs.reduce((s, e) => s + e, 0) / Math.max(1, errs.length);
      return {
        count: rows.length,
        mae: Number(mae.toFixed(3)),
        meanBias: Number(meanBias.toFixed(3)),
      };
    };

    const gA = groupStats(groupARows);
    const gB = groupStats(groupBRows);
    const maeGap = Number(Math.abs(gA.mae - gB.mae).toFixed(3));

    this.summary = {
      modelVersion: this.modelVersion,
      datasetLabel: this.datasetLabel,
      sampleCount: dataset.length,
      linearBaseline: linMetrics,
      randomForest: rfMetrics,
      fairness: {
        groupA: gA,
        groupB: gB,
        maeGap,
        status: maeGap <= 0.12 ? 'Balanced' : 'Review Recommended',
        note:
          maeGap <= 0.12
            ? 'Prediction error gap across synthetic cohort groups is within the 0.12 GPA fairness threshold.'
            : 'Error gap exceeds 0.12 GPA; review synthetic feature weighting before wider rollout.',
      },
    };
  }

  private predictRaw(f: PredictionFeatures) {
    const vec = featureVec(f);
    const preds = this.forest.map((tree) => predictTree(tree, vec));
    const rfMean = preds.reduce((s, p) => s + p, 0) / Math.max(1, preds.length);
    const linPred = predictLinear(this.linearWeights, f);
    // Blend 70% RF + 30% Linear so slider adjustments stay smooth and responsive
    const mean = Math.min(9.95, Math.max(4.5, rfMean * 0.7 + linPred * 0.3));
    const std = Math.sqrt(
      preds.reduce((s, p) => s + (p - rfMean) ** 2, 0) / Math.max(1, preds.length),
    );
    return { mean, std };
  }

  getSummary(): TrainedModelSummary {
    return this.summary;
  }

  predict(f: PredictionFeatures) {
    const { mean, std } = this.predictRaw(f);
    const band = Math.max(0.14, Math.min(0.42, Number((std * 1.1 + this.summary.randomForest.mae * 0.5).toFixed(2))));
    const predictedGpa = Number(mean.toFixed(2));
    const rangeLow = Number(Math.max(4.0, mean - band).toFixed(2));
    const rangeHigh = Number(Math.min(10.0, mean + band).toFixed(2));
    const confidencePct = Math.round(Math.max(68, Math.min(93, 94 - band * 42)));

    const factors: Array<{ name: string; impact: number; direction: 'up' | 'down'; detail: string }> = [
      {
        name: `Internal Marks (${Math.round(f.internalPct)}%)`,
        impact: Number((((f.internalPct - 72) / 100) * 1.1).toFixed(2)),
        direction: f.internalPct >= 72 ? ('up' as const) : ('down' as const),
        detail: f.internalPct >= 75 ? 'Strong internal assessment base' : 'Focus on upcoming lab & quiz points',
      },
      {
        name: `Previous GPA (${f.previousGpa.toFixed(2)})`,
        impact: Number(((f.previousGpa - 7.8) * 0.35).toFixed(2)),
        direction: f.previousGpa >= 7.8 ? ('up' as const) : ('down' as const),
        detail: 'Historical semester baseline',
      },
      {
        name: `Attendance (${Math.round(f.attendancePct)}%)`,
        impact: Number((((f.attendancePct - 75) / 100) * 0.85).toFixed(2)),
        direction: f.attendancePct >= 75 ? ('up' as const) : ('down' as const),
        detail: f.attendancePct >= 75 ? 'Above the 75% safe threshold' : 'Building toward the 75% buffer',
      },
      {
        name: `Quiz Practice (${Math.round(f.quizAvg)}%)`,
        impact: Number((((f.quizAvg - 70) / 100) * 0.65).toFixed(2)),
        direction: f.quizAvg >= 70 ? ('up' as const) : ('down' as const),
        detail: f.quizAvg >= 75 ? 'Consistent active recall' : 'Adding short mock quizzes can help',
      },
    ].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

    return {
      modelVersion: this.modelVersion,
      predictedGpa,
      rangeLow,
      rangeHigh,
      confidencePct,
      modelMae: this.summary.randomForest.mae,
      modelR2: this.summary.randomForest.r2,
      factors,
      disclaimer: 'Estimate, not a guarantee — trained on clearly labelled synthetic data without wellbeing inputs.',
    };
  }
}

export const predictionEngine = new PredictionEngine();
