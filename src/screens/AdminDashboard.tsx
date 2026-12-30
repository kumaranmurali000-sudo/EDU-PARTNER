import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Users, CheckCircle2, Scale, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

interface AdminOverviewPayload {
  totalUsers: number;
  pendingApprovals: Array<{
    id: number;
    fullName: string;
    email: string;
    role: string;
    createdAt: string;
  }>;
  departments: Array<{
    id: number;
    code: string;
    name: string;
    hodName: string;
    adoptionPct: number;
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

export const AdminDashboard: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { navigate, language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();
  const isAdmin = isAuthenticated && user?.role === 'admin';
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading } = useQuery<AdminOverviewPayload>({
    queryKey: ['admin', 'overview'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/admin/overview');
      if (!res.ok) throw new Error('Unable to load admin overview');
      return res.json();
    },
    enabled: isAdmin,
  });

  const approveMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await authFetch(`/api/v1/admin/users/${userId}/approve`, { method: 'PATCH' });
      if (!res.ok) throw new Error('Unable to approve account');
      return res.json();
    },
    onSuccess: () => {
      setNotice(
        isTa
          ? 'கணக்கு அங்கீகரிக்கப்பட்டு தணிக்கைப் பதிவில் சேமிக்கப்பட்டது.'
          : 'Account approved and logged in the audit trail.'
      );
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {isTa ? 'நிர்வாக முகப்பு' : 'Admin Dashboard'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isTa
              ? 'வளாகப் பயன்பாடு, அணுகல் ஒப்புதல், AI மாதிரி பதிப்பு மற்றும் நியாயத் தன்மை சரிபார்ப்பு.'
              : 'Campus adoption, access approvals, ML model versioning, and fairness verification.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('users-roles')}
            className="rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-brand-soft"
          >
            {isTa ? 'பயனர்கள் & பங்குகள்' : 'Users & Roles'}
          </button>
          <button
            type="button"
            onClick={() => navigate('departments')}
            className="rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-brand-soft"
          >
            {isTa ? 'துறைகள்' : 'Departments'}
          </button>
          <button
            type="button"
            onClick={() => navigate('mock-analytics')}
            className="rounded-full bg-brand text-white px-3.5 py-2 text-xs font-semibold hover:opacity-95"
          >
            {isTa ? 'தேர்வு பகுப்பாய்வு' : 'Mock Analytics'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-[14px] border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {!isAdmin ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-brand mx-auto" />
          <p className="text-sm font-semibold text-ink">
            {isTa ? 'நிர்வாகி அணுகல் தேவை' : 'Administrator access required'}
          </p>
          <p className="text-xs text-ink-muted">
            {isTa
              ? 'நிலுவையில் உள்ள ஒப்புதல்கள் மற்றும் மாதிரி நியாயத் தன்மை சரிபார்ப்புகளைக் காண நிர்வாகி கணக்கில் உள்நுழையவும்.'
              : 'Sign in with an administrator account to review pending approvals and model fairness checks.'}
          </p>
        </div>
      ) : isLoading || !data ? (
        <div className="h-64 animate-pulse rounded-[20px] bg-surface border border-border" />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'பதிவுசெய்த பயனர்கள்' : 'Registered Users'}
              </p>
              <p className="font-display text-3xl font-bold text-brand mt-1 flex items-center gap-2">
                <Users className="w-6 h-6" />
                {data.totalUsers}
              </p>
            </div>
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'ஒப்புதல் நிலுவை' : 'Pending Approvals'}
              </p>
              <p className="font-display text-3xl font-bold text-ink mt-1">{data.pendingApprovals.length}</p>
            </div>
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'மாதிரி பதிப்பு' : 'Model Version'}
              </p>
              <p className="font-display text-lg font-bold text-ink mt-2">{data.modelSummary.modelVersion}</p>
              <p className="text-xs text-ink-muted">RF MAE {data.modelSummary.randomForest.mae} · R² {data.modelSummary.randomForest.r2}</p>
            </div>
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'நியாயத் தன்மை சரிபார்ப்பு' : 'Fairness Check'}
              </p>
              <p className="font-display text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-2 inline-flex items-center gap-1.5">
                <Scale className="w-5 h-5" />
                {data.modelSummary.fairness.status}
              </p>
              <p className="text-xs text-ink-muted">
                {isTa ? `பிழை இடைவெளி: ${data.modelSummary.fairness.maeGap}` : `Error gap: ${data.modelSummary.fairness.maeGap}`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-bold text-ink">
                  {isTa ? 'அணுகல் ஒப்புதல் வரிசை' : 'Access Approval Queue'}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('users-roles')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand"
                >
                  {isTa ? 'அனைத்தையும் நிர்வகி' : 'Manage all'} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {data.pendingApprovals.length === 0 ? (
                <div className="rounded-[14px] border border-border bg-bg/50 p-5 text-center text-xs text-ink-muted flex flex-col items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  {isTa ? 'அனைத்து வளாகக் கணக்குகளும் தற்போது அங்கீகரிக்கப்பட்டுள்ளன.' : 'All campus accounts are currently approved.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.pendingApprovals.map((u) => (
                    <div key={u.id} className="rounded-[14px] border border-border bg-bg/50 p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">{u.fullName}</p>
                        <p className="text-xs text-ink-muted">{u.email} · {u.role}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => approveMutation.mutate(u.id)}
                        disabled={approveMutation.isPending}
                        className="rounded-full bg-brand text-white px-4 py-1.5 text-xs font-semibold"
                      >
                        {isTa ? 'ஒப்புதல்' : 'Approve'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
              <h2 className="font-display text-base font-bold text-ink mb-4">
                {isTa ? 'துறை பயன்பாடு' : 'Department Adoption'}
              </h2>
              <div className="space-y-3.5">
                {data.departments.map((d) => (
                  <div key={d.id}>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-ink">{d.code} · {d.name}</span>
                      <span className="text-brand">{d.adoptionPct}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-border overflow-hidden">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${d.adoptionPct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink">
              {isTa ? 'மாதிரி துல்லியம் & நியாயத் தன்மை அறிக்கை' : 'Model Accuracy & Fairness Report'}
            </h2>
            <p className="text-xs text-ink-muted mt-1">
              {data.modelSummary.datasetLabel} · {isTa ? 'மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல' : 'Estimate, not a guarantee'}
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div className="rounded-[14px] bg-bg/60 border border-border p-4">
                <p className="text-xs text-ink-muted font-semibold">
                  {isTa ? 'நேரியல் அடிப்படை மாதிரி (OLS)' : 'Linear Baseline (OLS)'}
                </p>
                <p className="font-display text-xl font-bold text-ink mt-1">MAE {data.modelSummary.linearBaseline.mae}</p>
                <p className="text-xs text-ink-muted">R² {data.modelSummary.linearBaseline.r2}</p>
              </div>
              <div className="rounded-[14px] bg-bg/60 border border-border p-4">
                <p className="text-xs text-ink-muted font-semibold">
                  {isTa ? 'ரேண்டம் ஃபாரஸ்ட் தொகுப்பு' : 'Random Forest Ensemble'}
                </p>
                <p className="font-display text-xl font-bold text-brand mt-1">MAE {data.modelSummary.randomForest.mae}</p>
                <p className="text-xs text-ink-muted">R² {data.modelSummary.randomForest.r2}</p>
              </div>
              <div className="rounded-[14px] bg-bg/60 border border-border p-4">
                <p className="text-xs text-ink-muted font-semibold">
                  {isTa ? 'குழு சமநிலை (A vs B)' : 'Group Parity (A vs B)'}
                </p>
                <p className="font-display text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                  Δ {data.modelSummary.fairness.maeGap}
                </p>
                <p className="text-xs text-ink-muted">
                  A: {data.modelSummary.fairness.groupA.mae} · B: {data.modelSummary.fairness.groupB.mae}
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
