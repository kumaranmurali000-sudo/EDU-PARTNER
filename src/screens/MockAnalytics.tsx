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
import { BarChart3 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

interface MockAnalyticsResponse {
  totalAttempts: number;
  avgAccuracyPct: number;
  byTopic: Array<{ topic: string; accuracyPct: number; questionsAnswered: number }>;
  recentAttempts: Array<{
    id: number;
    testTitle: string;
    courseCode: string;
    score: number;
    maxScore: number;
    accuracyPct: number;
  }>;
}

export const MockAnalytics: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { language } = useApp();
  const isTa = language === 'ta';
  const canView = isAuthenticated && (user?.role === 'admin' || user?.role === 'faculty');

  const { data, isLoading } = useQuery<MockAnalyticsResponse>({
    queryKey: ['admin', 'mock-analytics'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/admin/mock-analytics');
      if (!res.ok) throw new Error('Unable to load mock analytics');
      return res.json();
    },
    enabled: canView,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">
          {isTa ? 'மாதிரித் தேர்வு பகுப்பாய்வு' : 'Mock Test Analytics'}
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          {isTa
            ? 'மாணவர்கள் சிறப்பாகச் செயல்படும் தலைப்புகளையும் மீள்பார்வை தேவைப்படும் கருத்துகளையும் கண்டறியவும்.'
            : 'Identify topics where students excel and concepts ready for a supportive revision session.'}
        </p>
      </div>

      {!canView ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center text-sm text-ink-muted">
          {isTa
            ? 'குழு மாதிரிப் பகுப்பாய்வுகளைப் பார்க்க ஆசிரியர் அல்லது நிர்வாகி அணுகல் தேவை.'
            : 'Faculty or Administrator access is required to inspect cohort mock analytics.'}
        </div>
      ) : isLoading ? (
        <div className="h-64 animate-pulse rounded-[20px] bg-surface border border-border" />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'மொத்த முயற்சிகள்' : 'Total Attempts'}
              </p>
              <p className="font-display text-3xl font-bold text-brand mt-1">{data?.totalAttempts ?? 0}</p>
            </div>
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'சராசரி துல்லியம்' : 'Average Accuracy'}
              </p>
              <p className="font-display text-3xl font-bold text-ink mt-1">{data?.avgAccuracyPct ?? 0}%</p>
            </div>
          </div>

          <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink mb-4 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-brand" />
              {isTa ? 'தலைப்பு வாரியான துல்லியம்' : 'Accuracy by Topic'}
            </h2>
            {(data?.byTopic ?? []).length === 0 ? (
              <p className="text-sm text-ink-muted">
                {isTa
                  ? 'மாணவர்கள் மாதிரித் தேர்வுகளைச் சமர்ப்பித்தவுடன் பகுப்பாய்வு தானாக நிரப்பப்படும்.'
                  : 'Analytics will populate automatically once students submit mock tests.'}
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.byTopic}>
                    <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="accuracyPct" fill="#2563EB" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink mb-4">
              {isTa ? 'சமீபத்திய சமர்ப்பிப்புகள்' : 'Recent Submissions'}
            </h2>
            {(data?.recentAttempts ?? []).length === 0 ? (
              <div className="py-4 flex flex-col items-start gap-3">
                <p className="text-sm text-ink-muted">
                  {isTa ? 'இன்னும் சமீபத்திய சமர்ப்பிப்புகள் பதிவு செய்யப்படவில்லை.' : 'No recent submissions recorded yet.'}
                </p>
                <EmptyPdfButton
                  title="Mock Test Analytics Report"
                  subtitle="Blank printable faculty submission log PDF"
                  filename="EduPartner_Mock_Analytics_Template"
                  fields={['Department', 'Course', 'Faculty', 'Date']}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-ink-muted">
                      <th className="py-2 pr-3">{isTa ? 'பாடம்' : 'Course'}</th>
                      <th className="py-2 pr-3">{isTa ? 'தேர்வு' : 'Test'}</th>
                      <th className="py-2 pr-3">{isTa ? 'மதிப்பெண்' : 'Score'}</th>
                      <th className="py-2">{isTa ? 'துல்லியம்' : 'Accuracy'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(data?.recentAttempts ?? []).map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 pr-3 font-semibold text-brand">{row.courseCode}</td>
                        <td className="py-3 pr-3 text-ink">{row.testTitle}</td>
                        <td className="py-3 pr-3 text-ink-muted">
                          {row.score} / {row.maxScore}
                        </td>
                        <td className="py-3 font-semibold text-ink">{row.accuracyPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
