import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { EmptyPdfButton } from '../components/EmptyPdfButton';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { CheckCircle2, Info, Clock, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

interface TopicRow {
  topic: string;
  correct: number;
  total: number;
  pct: number;
}

interface AttemptRow {
  id: number;
  mockTestId: number;
  testTitle: string;
  courseCode: string;
  score: number;
  maxScore: number;
  accuracyPct: number;
  timeTakenSec: number;
  topicBreakdownJson: TopicRow[];
  submittedAt: string;
}

interface ReviewRow {
  questionId: number;
  topic: string;
  prompt: string;
  options: string[];
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export const TestResults: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { navigate, language } = useApp();
  const isTa = language === 'ta';

  const { data, isLoading } = useQuery<{
    attempts: AttemptRow[];
    latestReview: ReviewRow[];
  }>({
    queryKey: ['test-results'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/tests/results/history');
      if (!res.ok) throw new Error('Unable to load test results');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const latest = data?.attempts?.[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {isTa ? 'தேர்வு முடிவுகள்' : 'Test Results'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isTa
              ? 'உங்கள் துல்லியம், தலைப்புத் தேர்ச்சி மற்றும் விளக்கங்களை மதிப்பாய்வு செய்யுங்கள்.'
              : 'Review accuracy, topic mastery, and step-by-step explanations from your completed runs.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('mock-tests')}
          className="rounded-full bg-brand text-white px-5 py-2 text-xs font-semibold hover:opacity-95 transition"
        >
          {isTa ? 'மற்றொரு மாதிரித் தேர்வு எழுதுக' : 'Take Another Mock Test'}
        </button>
      </div>

      {!isAuthenticated ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center text-sm text-ink-muted">
          {isTa
            ? 'உங்கள் மாதிரித் தேர்வு முயற்சிகள் மற்றும் தலைப்புத் தேர்ச்சியைப் பார்க்க உள்நுழையவும்.'
            : 'Sign in to review your graded mock test attempts and topic mastery breakdown.'}
        </div>
      ) : isLoading ? (
        <div className="h-64 animate-pulse rounded-[20px] bg-surface border border-border" />
      ) : !latest ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center space-y-3">
          <Trophy className="w-8 h-8 text-brand mx-auto" />
          <p className="text-sm font-semibold text-ink">
            {isTa ? 'இன்னும் முடிந்த முயற்சிகள் இல்லை' : 'No completed attempts yet'}
          </p>
          <p className="text-xs text-ink-muted">
            {isTa
              ? 'உங்கள் தலைப்புத் தேர்ச்சியையும் விரிவான மதிப்பாய்வையும் பார்க்க மாதிரித் தேர்வைத் தொடங்குங்கள்.'
              : 'Start a mock test to see your topic mastery and detailed review here.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => navigate('mock-tests')}
              className="rounded-full bg-brand text-white px-5 py-2 text-xs font-semibold"
            >
              {isTa ? 'மாதிரித் தேர்வுகளுக்குச் செல்' : 'Go to Mock Tests'}
            </button>
            <EmptyPdfButton
              title="Mock Test Results Sheet"
              subtitle="Blank printable assessment review PDF"
              filename="EduPartner_Test_Results_Template"
              fields={['Student Name', 'Course', 'Test Title', 'Date']}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'சமீபத்திய மதிப்பெண்' : 'Latest Score'}
              </p>
              <p className="font-display text-3xl font-bold text-brand mt-1">
                {latest.score} / {latest.maxScore}
              </p>
              <p className="text-xs text-ink-muted mt-1">{latest.courseCode} · {latest.testTitle}</p>
            </div>
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'துல்லியம்' : 'Accuracy'}
              </p>
              <p className="font-display text-3xl font-bold text-ink mt-1">{latest.accuracyPct}%</p>
              <p className="text-xs text-ink-muted mt-1">
                {isTa ? 'நிலையான முன்னேற்றம் தேர்வு நம்பிக்கையை வளர்க்கும்' : 'Steady progress builds exam confidence'}
              </p>
            </div>
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'எடுத்த நேரம்' : 'Time Taken'}
              </p>
              <p className="font-display text-3xl font-bold text-ink mt-1 inline-flex items-center gap-2">
                <Clock className="w-6 h-6 text-brand" />
                {Math.max(1, Math.round(latest.timeTakenSec / 60))}{isTa ? ' நிமி' : 'm'}
              </p>
              <p className="text-xs text-ink-muted mt-1">{new Date(latest.submittedAt).toLocaleDateString()}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-[20px] bg-surface border border-border p-6">
              <h2 className="font-display text-base font-bold text-ink mb-4">
                {isTa ? 'தலைப்புத் தேர்ச்சி' : 'Topic Mastery'}
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={latest.topicBreakdownJson}>
                    <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="pct" fill="#7C5CD6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-[20px] bg-surface border border-border p-6">
              <h2 className="font-display text-base font-bold text-ink mb-4">
                {isTa ? 'முந்தைய முயற்சிகள்' : 'Previous Runs'}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-ink-muted">
                      <th className="py-2 pr-2">{isTa ? 'தேர்வு' : 'Test'}</th>
                      <th className="py-2 pr-2">{isTa ? 'மதிப்பெண்' : 'Score'}</th>
                      <th className="py-2">{isTa ? 'துல்லியம்' : 'Accuracy'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(data?.attempts ?? []).map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-2 font-medium text-ink">
                          {a.courseCode} · {a.testTitle}
                        </td>
                        <td className="py-2.5 pr-2 text-ink-muted">{a.score}/{a.maxScore}</td>
                        <td className="py-2.5 font-semibold text-brand">{a.accuracyPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="rounded-[20px] bg-surface border border-border p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-ink">
              {isTa ? 'கேள்வி மதிப்பாய்வு' : 'Question Review'}
            </h2>
            {(data?.latestReview ?? []).map((r, i) => (
              <div key={r.questionId} className="rounded-[14px] border border-border bg-bg/50 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brand">Q{i + 1} · {r.topic}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      r.isCorrect
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                        : 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200'
                    }`}
                  >
                    {r.isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Info className="w-3.5 h-3.5" />}
                    {r.isCorrect ? (isTa ? 'சரி' : 'Correct') : isTa ? 'மீள்பார்வை பரிந்துரை' : 'Review Recommended'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink">{r.prompt}</p>
                <p className="text-xs text-ink-muted">
                  {isTa ? 'உங்கள் பதில்:' : 'Your answer:'}{' '}
                  <strong className="text-ink">
                    {r.options[r.selectedIndex] ?? (isTa ? 'தேர்ந்தெடுக்கப்படவில்லை' : 'Not selected')}
                  </strong>{' '}
                  · {isTa ? 'சரியான பதில்:' : 'Best answer:'}{' '}
                  <strong className="text-emerald-700 dark:text-emerald-300">{r.options[r.correctIndex]}</strong>
                </p>
                <p className="text-xs text-ink-muted leading-relaxed bg-surface rounded-[10px] border border-border/60 p-2.5">
                  {r.explanation}
                </p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
