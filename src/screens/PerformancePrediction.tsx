import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Sparkles, SlidersHorizontal, Save, Info, CheckCircle2, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

interface PredictionFactor {
  name: string;
  impact: number;
  direction: 'up' | 'down' | 'positive' | 'support';
  detail: string;
}

interface PredictionResult {
  predictedGpa: number;
  rangeLow: number;
  rangeHigh: number;
  confidencePct: number;
  modelVersion: string;
  modelMae: number;
  modelR2: number;
  factors: PredictionFactor[];
  disclaimer: string;
}

interface PredictionResponse {
  features: {
    attendancePct: number;
    internalPct: number;
    quizAvg: number;
    previousGpa: number;
  };
  prediction: PredictionResult;
  subjectForecast: Array<{
    code: string;
    title: string;
    predictedGrade: string;
    score: number;
  }>;
  modelSummary: {
    modelVersion: string;
    sampleCount: number;
    datasetLabel: string;
    linearBaseline: { mae: number; r2: number };
    randomForest: { mae: number; r2: number };
    fairness: {
      groupA: { count: number; mae: number; meanBias: number };
      groupB: { count: number; mae: number; meanBias: number };
      maeGap: number;
      status: string;
      note: string;
    };
  };
}

const PREVIEW_DATA: PredictionResponse = {
  features: { attendancePct: 86.5, internalPct: 84.0, quizAvg: 82.0, previousGpa: 8.62 },
  prediction: {
    predictedGpa: 8.74,
    rangeLow: 8.48,
    rangeHigh: 9.0,
    confidencePct: 86,
    modelVersion: 'rf-ensemble-v1.2-synthetic',
    modelMae: 0.21,
    modelR2: 0.84,
    factors: [
      { name: 'Previous GPA', impact: 0.44, direction: 'up', detail: 'Consistent semester foundation supports strong growth.' },
      { name: 'Internal Marks', impact: 0.31, direction: 'up', detail: 'Solid continuous assessments lift projected finals.' },
      { name: 'Attendance', impact: 0.16, direction: 'up', detail: 'Steady attendance keeps you well above the 75% threshold.' },
      { name: 'Quiz Practice', impact: -0.05, direction: 'down', detail: 'Targeted topic quizzes can add +0.2 GPA momentum.' },
    ],
    disclaimer: 'Estimate, not a guarantee',
  },
  subjectForecast: [
    { code: 'CS301', title: 'Machine Learning', predictedGrade: 'A+', score: 88 },
    { code: 'CS304', title: 'Database Systems', predictedGrade: 'A', score: 81 },
    { code: 'CS308', title: 'Operating Systems', predictedGrade: 'A+', score: 85 },
    { code: 'CS312', title: 'Computer Networks', predictedGrade: 'A', score: 79 },
  ],
  modelSummary: {
    modelVersion: 'rf-ensemble-v1.2-synthetic',
    sampleCount: 200,
    datasetLabel: 'Synthetic Campus Dataset (n=200, no mood/wellbeing features)',
    linearBaseline: { mae: 0.26, r2: 0.78 },
    randomForest: { mae: 0.21, r2: 0.84 },
    fairness: {
      groupA: { count: 25, mae: 0.21, meanBias: 0.01 },
      groupB: { count: 25, mae: 0.22, meanBias: -0.01 },
      maeGap: 0.01,
      status: 'Balanced',
      note: 'Prediction error gap is balanced across synthetic cohort groups.',
    },
  },
};

export const PerformancePrediction: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<PredictionResponse>({
    queryKey: ['predictions', 'me'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/predictions/me');
      if (!res.ok) throw new Error('Unable to load prediction');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const baseData = isAuthenticated && data ? data : PREVIEW_DATA;

  const [attendancePct, setAttendancePct] = useState(baseData.features.attendancePct);
  const [internalPct, setInternalPct] = useState(baseData.features.internalPct);
  const [quizAvg, setQuizAvg] = useState(baseData.features.quizAvg);
  const [previousGpa, setPreviousGpa] = useState(baseData.features.previousGpa);
  const [liveResult, setLiveResult] = useState<PredictionResult | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    if (data?.features) {
      setAttendancePct(data.features.attendancePct);
      setInternalPct(data.features.internalPct);
      setQuizAvg(data.features.quizAvg);
      setPreviousGpa(data.features.previousGpa);
      setLiveResult(null);
    }
  }, [data]);

  const whatIfMutation = useMutation({
    mutationFn: async (payload: {
      attendancePct: number;
      internalPct: number;
      quizAvg: number;
      previousGpa: number;
      save?: boolean;
    }) => {
      const res = await authFetch('/api/v1/predictions/what-if', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Simulation failed');
      return res.json() as Promise<{ prediction: PredictionResult }>;
    },
    onSuccess: (res, vars) => {
      setLiveResult(res.prediction);
      if (vars.save) {
        setSaveNotice('Snapshot saved to your prediction history.');
        queryClient.invalidateQueries({ queryKey: ['students', 'dashboard'] });
        setTimeout(() => setSaveNotice(null), 3500);
      }
    },
  });

  const previewEstimate = () => {
    const weighted = previousGpa * 0.48 + (internalPct / 10) * 0.28 + (quizAvg / 10) * 0.14 + (attendancePct / 10) * 0.1;
    const clamped = Math.max(4.5, Math.min(9.95, Number(weighted.toFixed(2))));
    return {
      ...PREVIEW_DATA.prediction,
      predictedGpa: clamped,
      rangeLow: Number(Math.max(4.0, clamped - 0.25).toFixed(2)),
      rangeHigh: Number(Math.min(10.0, clamped + 0.25).toFixed(2)),
    };
  };

  const activePrediction = isAuthenticated
    ? (liveResult ?? baseData.prediction)
    : previewEstimate();

  const handleSimulate = (save = false) => {
    if (!isAuthenticated) {
      setSaveNotice(
        isTa
          ? 'கணிப்புப் பதிவுகளைச் சேமிக்க Google அல்லது Facebook மூலம் உள்நுழையவும்.'
          : 'Sign in with Google or Facebook to save prediction snapshots.'
      );
      setTimeout(() => setSaveNotice(null), 3000);
      return;
    }
    whatIfMutation.mutate({ attendancePct, internalPct, quizAvg, previousGpa, save });
  };

  const handleReset = () => {
    setAttendancePct(baseData.features.attendancePct);
    setInternalPct(baseData.features.internalPct);
    setQuizAvg(baseData.features.quizAvg);
    setPreviousGpa(baseData.features.previousGpa);
    setLiveResult(null);
  };

  if (isAuthenticated && isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-[20px] bg-surface border border-border" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-72 animate-pulse rounded-[20px] bg-surface border border-border" />
          <div className="h-72 animate-pulse rounded-[20px] bg-surface border border-border" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {isTa ? 'மதிப்பெண் கணிப்பு' : 'Performance Prediction'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isTa
              ? 'வருகை, உள் மதிப்பீடுகள் மற்றும் வினாடி வினா உங்கள் பருவ முடிவை எவ்வாறு மாற்றுகின்றன என்பதைப் பாருங்கள்.'
              : 'Explore how attendance, internals, and quiz momentum shape your semester outlook.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3.5 py-1.5 text-xs font-medium text-brand border border-border">
          <Info className="w-3.5 h-3.5" />
          {isTa ? 'மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல' : 'Estimate, not a guarantee'}
        </span>
      </div>

      {isError && (
        <div className="rounded-[20px] border border-amber-300 bg-amber-50/80 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200">
          {isTa
            ? 'நேரடி கணிப்பு அளவீடுகள் மீண்டும் இணையும் வரை மாதிரி முன்னோட்டம் காட்டப்படுகிறது.'
            : 'Showing benchmark preview while live prediction metrics reconnect.'}
        </div>
      )}

      {!isAuthenticated && (
        <div className="rounded-[20px] border border-border bg-brand-soft/60 p-4 text-sm text-ink flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-brand shrink-0" />
          {isTa
            ? 'முன்னோட்ட நிலை செயல்பாட்டில் உள்ளது. உங்கள் பாடங்களிலிருந்து கணிப்புகளைப் பெற உள்நுழையவும்.'
            : 'Preview mode active. Sign in to compute predictions from your enrolled courses.'}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-[20px] bg-surface border border-border p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider font-semibold text-ink-muted">
                {isTa ? 'கணிக்கப்பட்ட பருவ GPA' : 'Predicted Semester GPA'}
              </p>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="font-display text-5xl font-bold text-brand">
                  {activePrediction.predictedGpa.toFixed(2)}
                </span>
                <span className="text-sm font-medium text-ink-muted">
                  {isTa ? 'வரம்பு' : 'Range'} {activePrediction.rangeLow.toFixed(2)} – {activePrediction.rangeHigh.toFixed(2)}
                </span>
              </div>
              <p className="text-xs text-ink-muted mt-2">
                {isTa ? 'நம்பிக்கை:' : 'Confidence:'}{' '}
                <strong className="text-ink">{activePrediction.confidencePct}%</strong> ·{' '}
                {isTa ? 'மாதிரி:' : 'Model:'}{' '}
                <strong className="text-ink">{activePrediction.modelVersion}</strong> ·{' '}
                {isTa ? 'மனநிலை பதிவுகள் ஒருபோதும் பயன்படுத்தப்படாது.' : 'Mood check-ins are never used.'}
              </p>
            </div>
            <div className="rounded-[16px] bg-brand-soft px-4 py-3 text-right border border-border">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                {isTa ? 'மாதிரி பிழை (MAE)' : 'Model Error (MAE)'}
              </p>
              <p className="font-display text-xl font-bold text-ink mt-0.5">±{activePrediction.modelMae}</p>
              <p className="text-[11px] text-ink-muted">R² {isTa ? 'மதிப்பெண்' : 'score'}: {activePrediction.modelR2}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activePrediction.factors.map((f) => (
              <div key={f.name} className="rounded-[14px] border border-border bg-bg/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">{f.name}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      f.direction === 'positive' || f.direction === 'up'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                        : 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {f.impact >= 0 ? '+' : ''}{f.impact} GPA est.
                  </span>
                </div>
                <p className="text-xs text-ink-muted mt-1.5 leading-relaxed">{f.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <SlidersHorizontal className="w-4 h-4 text-brand" />
              <h2 className="font-display text-base font-bold text-ink">
                {isTa ? 'மாற்று-நிலை உருவகப்படுத்துதல்' : 'What-If Simulator'}
              </h2>
            </div>

            <div className="space-y-4">
              <label className="block">
                <div className="flex justify-between text-xs font-medium mb-1">
                  <span className="text-ink-muted">{isTa ? 'வருகை %' : 'Attendance %'}</span>
                  <span className="text-ink font-semibold">{attendancePct.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  step={0.5}
                  value={attendancePct}
                  onChange={(e) => setAttendancePct(Number(e.target.value))}
                  className="w-full accent-[#7C5CD6]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs font-medium mb-1">
                  <span className="text-ink-muted">{isTa ? 'உள் மதிப்பீடு %' : 'Internal Assessment %'}</span>
                  <span className="text-ink font-semibold">{internalPct.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  step={0.5}
                  value={internalPct}
                  onChange={(e) => setInternalPct(Number(e.target.value))}
                  className="w-full accent-[#7C5CD6]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs font-medium mb-1">
                  <span className="text-ink-muted">{isTa ? 'வினாடி வினா சராசரி %' : 'Quiz Average %'}</span>
                  <span className="text-ink font-semibold">{quizAvg.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  step={0.5}
                  value={quizAvg}
                  onChange={(e) => setQuizAvg(Number(e.target.value))}
                  className="w-full accent-[#7C5CD6]"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs font-medium mb-1">
                  <span className="text-ink-muted">{isTa ? 'முந்தைய GPA' : 'Previous GPA'}</span>
                  <span className="text-ink font-semibold">{previousGpa.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={10}
                  step={0.05}
                  value={previousGpa}
                  onChange={(e) => setPreviousGpa(Number(e.target.value))}
                  className="w-full accent-[#7C5CD6]"
                />
              </label>
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleSimulate(false)}
                disabled={whatIfMutation.isPending}
                className="flex-1 rounded-full bg-brand text-white px-4 py-2.5 text-sm font-semibold hover:opacity-95 transition disabled:opacity-60"
              >
                {whatIfMutation.isPending
                  ? isTa
                    ? 'கணக்கிடுகிறது...'
                    : 'Calculating...'
                  : isTa
                    ? 'உருவகப்படுத்து'
                    : 'Run Simulation'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                aria-label={isTa ? 'மீட்டமை' : 'Reset sliders'}
                className="rounded-full border border-border bg-bg px-3 py-2.5 text-ink hover:bg-brand-soft transition"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleSimulate(true)}
              disabled={whatIfMutation.isPending}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-soft transition"
            >
              <Save className="w-3.5 h-3.5" />
              {isTa ? 'நிலையைச் சேமி' : 'Save Snapshot'}
            </button>
            {saveNotice && (
              <p className="text-xs text-center text-emerald-700 dark:text-emerald-300 font-medium">{saveNotice}</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
          <h2 className="font-display text-base font-bold text-ink mb-4">
            {isTa ? 'பாட வாரியான முன்னறிவிப்பு' : 'Subject Forecast'}
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={baseData.subjectForecast} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="score" radius={[8, 8, 0, 0]}>
                  {baseData.subjectForecast.map((entry, idx) => (
                    <Cell key={entry.code} fill={idx % 2 === 0 ? '#7C5CD6' : '#2563EB'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
          <h2 className="font-display text-base font-bold text-ink">
            {isTa ? 'மாதிரி அளவுகோல் ஒப்பீடு' : 'Model Benchmark Comparison'}
          </h2>
          <p className="text-xs text-ink-muted mt-1">{baseData.modelSummary.datasetLabel}</p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase text-ink-muted">
                  <th className="py-2 pr-3">{isTa ? 'மாதிரி' : 'Model'}</th>
                  <th className="py-2 pr-3">{isTa ? 'MAE (குறைவானது சிறந்தது)' : 'MAE (lower better)'}</th>
                  <th className="py-2">{isTa ? 'R² (அதிகமானது சிறந்தது)' : 'R² (higher better)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                <tr>
                  <td className="py-3 pr-3 font-medium text-ink">Linear Baseline (OLS)</td>
                  <td className="py-3 pr-3 text-ink-muted">{baseData.modelSummary.linearBaseline.mae}</td>
                  <td className="py-3 text-ink-muted">{baseData.modelSummary.linearBaseline.r2}</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 font-semibold text-brand">Random Forest Ensemble</td>
                  <td className="py-3 pr-3 font-semibold text-emerald-700 dark:text-emerald-300">
                    {baseData.modelSummary.randomForest.mae}
                  </td>
                  <td className="py-3 font-semibold text-emerald-700 dark:text-emerald-300">
                    {baseData.modelSummary.randomForest.r2}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-5 rounded-[14px] bg-bg/70 border border-border p-4 text-xs text-ink-muted leading-relaxed">
            <strong className="text-ink">{isTa ? 'நியாயச் சோதனை:' : 'Fairness check:'}</strong>{' '}
            {isTa ? 'குழு A MAE' : 'Group A MAE'} ({baseData.modelSummary.fairness.groupA.mae}) vs{' '}
            {isTa ? 'குழு B MAE' : 'Group B MAE'} ({baseData.modelSummary.fairness.groupB.mae}) —{' '}
            {isTa ? 'இடைவெளி' : 'gap'} {baseData.modelSummary.fairness.maeGap}. {isTa ? 'நிலை:' : 'Status:'}{' '}
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              {baseData.modelSummary.fairness.status}
            </span>.
          </div>
        </div>
      </div>
    </div>
  );
};
