import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Clock, Play, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

interface MockTestItem {
  id: number;
  title: string;
  topic: string;
  durationMins: number;
  totalMarks: number;
  difficulty: string;
  courseCode: string;
  courseTitle: string;
  questionCount: number;
  latestAttempt: {
    id: number;
    score: number;
    maxScore: number;
    accuracyPct: number;
  } | null;
}

interface QuestionItem {
  id: number;
  topic: string;
  prompt: string;
  options: string[];
  marks: number;
}

export const MockTests: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { navigate, language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();

  const [activeTestId, setActiveTestId] = useState<number | null>(null);
  const [responses, setResponses] = useState<Record<number, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: listData, isLoading } = useQuery<{ items: MockTestItem[] }>({
    queryKey: ['mock-tests'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/tests');
      if (!res.ok) throw new Error('Unable to load mock tests');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const { data: activeData, isLoading: loadingTest } = useQuery<{
    test: { id: number; title: string; durationMins: number; courseCode: string; totalMarks: number };
    questions: QuestionItem[];
  }>({
    queryKey: ['mock-test', activeTestId],
    queryFn: async () => {
      const res = await authFetch(`/api/v1/tests/${activeTestId}`);
      if (!res.ok) throw new Error('Unable to load test questions');
      return res.json();
    },
    enabled: isAuthenticated && activeTestId !== null,
  });

  useEffect(() => {
    if (!activeData?.test) return;
    setSecondsLeft(activeData.test.durationMins * 60);
    setElapsedSec(0);
    setResponses({});
  }, [activeData?.test?.id]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!activeTestId) throw new Error('No active test');
      const payload = {
        timeTakenSec: Math.max(1, elapsedSec),
        responses: Object.entries(responses).map(([qid, selectedIndex]) => ({
          questionId: Number(qid),
          selectedIndex,
        })),
      };
      const res = await authFetch(`/api/v1/tests/${activeTestId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Could not submit mock test.');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mock-tests'] });
      queryClient.invalidateQueries({ queryKey: ['test-results'] });
      setActiveTestId(null);
      navigate('test-results');
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
    },
  });

  useEffect(() => {
    if (!activeTestId || !activeData?.test || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          if (!submitMutation.isPending) {
            submitMutation.mutate();
          }
          return 0;
        }
        return prev - 1;
      });
      setElapsedSec((e) => e + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTestId, activeData?.test?.id]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (activeTestId !== null) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-surface border border-border p-4 sticky top-20 z-10 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTestId(null)}
              className="rounded-full border border-border bg-bg p-2 hover:bg-brand-soft transition"
              aria-label="Back to tests"
            >
              <ArrowLeft className="w-4 h-4 text-ink" />
            </button>
            <div>
              <p className="text-xs font-bold text-brand">{activeData?.test.courseCode}</p>
              <h1 className="font-display text-lg font-bold text-ink">
                {activeData?.test.title || (isTa ? 'தேர்வு ஏற்றப்படுகிறது...' : 'Loading test...')}
              </h1>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full bg-brand-soft border border-border px-4 py-2 font-display text-sm font-bold text-brand">
            <Clock className="w-4 h-4" />
            {formatTimer(secondsLeft)}
          </div>
        </div>

        {loadingTest ? (
          <div className="h-64 animate-pulse rounded-[20px] bg-surface border border-border" />
        ) : (
          <div className="space-y-4">
            {activeData?.questions.map((q, idx) => (
              <div key={q.id} className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
                <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
                  <span className="font-semibold text-brand">
                    {isTa ? `கேள்வி ${idx + 1}` : `Question ${idx + 1}`} · {q.topic}
                  </span>
                  <span>
                    {q.marks} {isTa ? 'மதிப்பெண்' : `mark${q.marks === 1 ? '' : 's'}`}
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink mb-4">{q.prompt}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, oi) => {
                    const selected = responses[q.id] === oi;
                    return (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => setResponses((prev) => ({ ...prev, [q.id]: oi }))}
                        className={`text-left rounded-[12px] border px-4 py-3 text-sm transition ${
                          selected
                            ? 'border-brand bg-brand-soft text-brand font-semibold'
                            : 'border-border bg-bg/60 text-ink hover:bg-brand-soft/40'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {errorMsg && (
              <div className="rounded-[12px] bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                {errorMsg}
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveTestId(null)}
                className="rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-ink"
              >
                {isTa ? 'ரத்து' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => submitMutation.mutate()}
                disabled={submitMutation.isPending}
                className="rounded-full bg-brand text-white px-6 py-2.5 text-sm font-semibold hover:opacity-95 disabled:opacity-60"
              >
                {submitMutation.isPending
                  ? isTa
                    ? 'மதிப்பிடுகிறது...'
                    : 'Grading on server...'
                  : isTa
                    ? 'சமர்ப்பி & முடிவுகளைப் பார்'
                    : 'Submit & View Results'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const items = listData?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {isTa ? 'மாதிரித் தேர்வுகள்' : 'Mock Tests'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isTa
              ? 'நேரக் கட்டுப்பாட்டுடன் கூடிய மாதிரித் தேர்வுகளை எழுதி உடனடித் திறன் மதிப்பாய்வைப் பெறுங்கள்.'
              : 'Practice timed assessments graded directly on the server with topic-level mastery feedback.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('test-results')}
          className="rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-soft transition"
        >
          {isTa ? 'முந்தைய முடிவுகளைப் பார்' : 'View Previous Results'}
        </button>
      </div>

      {!isAuthenticated && (
        <div className="rounded-[20px] border border-border bg-brand-soft/60 p-5 text-sm text-ink">
          {isTa
            ? 'நேரக் கட்டுப்பாட்டு மாதிரித் தேர்வுகளை எழுதவும் உங்கள் மதிப்பெண்களைச் சேமிக்கவும் உள்நுழையவும்.'
            : 'Sign in with your account to unlock timed mock tests and save your graded attempts.'}
        </div>
      )}

      {isAuthenticated && isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((k) => (
            <div key={k} className="h-44 animate-pulse rounded-[20px] bg-surface border border-border" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {items.map((test) => (
            <div key={test.id} className="rounded-[20px] bg-surface border border-border p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft text-brand px-2.5 py-0.5 text-xs font-bold">
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    {test.courseCode}
                  </span>
                  <span className="text-xs font-medium text-ink-muted capitalize">{test.difficulty}</span>
                </div>
                <h2 className="font-display text-lg font-bold text-ink">{test.title}</h2>
                <p className="text-xs text-ink-muted mt-1">
                  {isTa
                    ? `தலைப்பு: ${test.topic} · ${test.questionCount} கேள்விகள் · ${test.durationMins} நிமிடம் · ${test.totalMarks} மதிப்பெண்கள்`
                    : `Topic: ${test.topic} · ${test.questionCount} questions · ${test.durationMins} mins · ${test.totalMarks} marks`}
                </p>

                {test.latestAttempt && (
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-[12px] bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isTa ? 'கடைசி மதிப்பெண்:' : 'Last run:'} {test.latestAttempt.score}/{test.latestAttempt.maxScore} ({test.latestAttempt.accuracyPct}%)
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveTestId(test.id)}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-brand text-white px-5 py-2.5 text-sm font-semibold hover:opacity-95 transition"
              >
                <Play className="w-4 h-4" />
                {test.latestAttempt
                  ? isTa
                    ? 'மீண்டும் தேர்வு எழுது'
                    : 'Retake Test'
                  : isTa
                    ? 'நேரத் தேர்வைத் தொடங்கு'
                    : 'Start Timed Test'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
