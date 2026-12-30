import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

interface DepartmentRow {
  id: number;
  code: string;
  name: string;
  hodName: string;
  adoptionPct: number;
}

export const AdminDepartments: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();
  const canView = isAuthenticated && (user?.role === 'admin' || user?.role === 'faculty');
  const isAdmin = isAuthenticated && user?.role === 'admin';

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [hodName, setHodName] = useState('');
  const [adoptionPct, setAdoptionPct] = useState(50);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{ items: DepartmentRow[] }>({
    queryKey: ['admin', 'departments'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/admin/departments');
      if (!res.ok) throw new Error('Unable to load departments');
      return res.json();
    },
    enabled: canView,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/admin/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, name, hodName, adoptionPct }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || json?.message || (isTa ? 'துறையைச் சேர்க்க முடியவில்லை.' : 'Failed to add department.'));
      return json;
    },
    onSuccess: () => {
      setCode('');
      setName('');
      setHodName('');
      setAdoptionPct(50);
      setFeedback(
        isTa
          ? 'துறை உருவாக்கப்பட்டு பயன்பாட்டு கண்காணிப்பில் சேர்க்கப்பட்டது.'
          : 'Department created and added to adoption tracking.',
      );
      queryClient.invalidateQueries({ queryKey: ['admin', 'departments'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
    onError: (err: Error) => {
      setFeedback(err.message);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">
          {isTa ? 'துறைகள்' : 'Departments'}
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          {isTa
            ? 'வளாகம் முழுவதும் துறை பயன்பாட்டைக் கண்காணித்து புதிய கல்விப் பிரிவுகளைப் பதிவு செய்யுங்கள்.'
            : 'Monitor department adoption across campus and register new academic units.'}
        </p>
      </div>

      {!canView ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center text-sm text-ink-muted">
          {isTa
            ? 'துறை பயன்பாட்டுப் பதிவுகளைப் பார்க்க ஆசிரியர் அல்லது நிர்வாகி அணுகல் தேவை.'
            : 'Faculty or Administrator access is required to view department adoption records.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {isLoading ? (
              <div className="sm:col-span-2 h-44 animate-pulse rounded-[20px] bg-surface border border-border" />
            ) : (
              (data?.items ?? []).map((dept) => (
                <div key={dept.id} className="rounded-[20px] bg-surface border border-border p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft text-brand px-2.5 py-0.5 text-xs font-bold">
                      <Building2 className="w-3.5 h-3.5" />
                      {dept.code}
                    </span>
                    <span className="font-display text-lg font-bold text-ink">{dept.adoptionPct}%</span>
                  </div>
                  <h2 className="font-display text-base font-bold text-ink mt-3">{dept.name}</h2>
                  <p className="text-xs text-ink-muted mt-1">
                    {isTa ? `துறைத் தலைவர்: ${dept.hodName}` : `HoD: ${dept.hodName}`}
                  </p>
                  <div className="w-full h-2 rounded-full bg-border mt-4 overflow-hidden">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${dept.adoptionPct}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>

          {isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setFeedback(null);
                createMutation.mutate();
              }}
              className="rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-4 h-fit"
            >
              <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
                <Plus className="w-4 h-4 text-brand" />
                {isTa ? 'துறை சேர்' : 'Add Department'}
              </h2>
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {isTa ? 'குறியீடு' : 'Code'}
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={10}
                  placeholder={isTa ? 'எ.கா. AIDS' : 'e.g. AIDS'}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {isTa ? 'துறைப் பெயர்' : 'Department Name'}
                </label>
                <input
                  required
                  minLength={3}
                  placeholder={isTa ? 'AI & தரவு அறிவியல்' : 'AI & Data Science'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {isTa ? 'துறைத் தலைவர்' : 'Head of Department'}
                </label>
                <input
                  required
                  minLength={3}
                  placeholder="Dr. Meera Sundaram"
                  value={hodName}
                  onChange={(e) => setHodName(e.target.value)}
                  className="w-full rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {isTa ? `ஆரம்பப் பயன்பாடு: ${adoptionPct}%` : `Initial Adoption: ${adoptionPct}%`}
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={adoptionPct}
                  onChange={(e) => setAdoptionPct(Number(e.target.value))}
                  className="w-full accent-[#7C5CD6]"
                />
              </div>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="w-full rounded-full bg-brand text-white py-2.5 text-sm font-semibold hover:opacity-95 disabled:opacity-60"
              >
                {createMutation.isPending
                  ? isTa
                    ? 'சேமிக்கிறது...'
                    : 'Saving...'
                  : isTa
                    ? 'துறையை உருவாக்கு'
                    : 'Create Department'}
              </button>
              {feedback && <p className="text-xs text-ink-muted text-center">{feedback}</p>}
            </form>
          )}
        </div>
      )}
    </div>
  );
};
