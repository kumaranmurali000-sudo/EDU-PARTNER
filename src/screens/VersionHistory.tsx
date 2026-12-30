import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { History, RotateCcw, Plus, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';
import { EmptyPdfButton } from '../components/EmptyPdfButton';

interface VersionRow {
  id: number;
  versionNumber: number;
  label: string;
  note: string;
  snapshotJson: {
    targetRole?: string;
    summary?: string;
    skillsJson?: string[];
    atsScore?: number;
  };
  createdAt: string;
}

export const VersionHistory: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { navigate, language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();

  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{
    resume: { atsScore: number; targetRole: string };
    versions: VersionRow[];
  }>({
    queryKey: ['resume'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/resume');
      if (!res.ok) throw new Error('Unable to load version history');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/resume/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: label.trim() || (isTa ? 'சோதனைச் சாவடி' : 'Checkpoint'),
          note: note.trim() || (isTa ? 'கைமுறை சேமிப்பு' : 'Manual save'),
        }),
      });
      if (!res.ok) throw new Error('Failed to create version');
      return res.json();
    },
    onSuccess: () => {
      setLabel('');
      setNote('');
      setNotice(isTa ? 'புதிய சுயவிவரப் பதிப்பு சேமிக்கப்பட்டது.' : 'New resume version saved.');
      queryClient.invalidateQueries({ queryKey: ['resume'] });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (versionId: number) => {
      const res = await authFetch(`/api/v1/resume/versions/${versionId}/restore`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to restore version');
      return res.json() as Promise<{ restoredFromVersion: number }>;
    },
    onSuccess: (res) => {
      setNotice(
        isTa
          ? `பதிப்பு #${res.restoredFromVersion} இலிருந்து சுயவிவரம் மீட்டெடுக்கப்பட்டது.`
          : `Restored resume from Version #${res.restoredFromVersion}.`,
      );
      queryClient.invalidateQueries({ queryKey: ['resume'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {isTa ? 'பதிப்பு வரலாறு' : 'Version History'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isTa
              ? 'சோதனைப் பதிப்புகளைச் சேமித்து, ATS மதிப்பெண்கள் மற்றும் திறன்களை ஒப்பிட்டு, முந்தைய வரைவுகளை எப்போது வேண்டுமானாலும் மீட்டெடுங்கள்.'
              : 'Save checkpoints, compare ATS scores and skills, and restore earlier drafts anytime.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('resume')}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-soft"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isTa ? 'சுயவிவர உருவாக்கிக்குத் திரும்பு' : 'Back to Resume Builder'}
        </button>
      </div>

      {notice && (
        <div className="rounded-[14px] border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {!isAuthenticated ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center text-sm text-ink-muted">
          {isTa
            ? 'உங்கள் தனிப்பட்ட வரலாற்றிலிருந்து சுயவிவரப் பதிப்புகளைச் சேமிக்கவும் மீட்டெடுக்கவும் உள்நுழையவும்.'
            : 'Sign in to save and restore resume checkpoints from your personal history.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-3 h-fit"
          >
            <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
              <Plus className="w-4 h-4 text-brand" />
              {isTa ? 'தற்போதைய நிலையைச் சேமி' : 'Save Current Snapshot'}
            </h2>
            <input
              required
              minLength={2}
              placeholder={isTa ? 'பெயர் (எ.கா. தரவு ஆய்வாளர் v2)' : 'Label (e.g. Data Analyst v2)'}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink"
            />
            <textarea
              rows={2}
              placeholder={isTa ? 'இந்தப் பதிப்பில் என்ன மாற்றப்பட்டது?' : 'What changed in this version?'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-[12px] border border-border bg-bg p-3 text-sm text-ink"
            />
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="w-full rounded-full bg-brand text-white py-2.5 text-sm font-semibold hover:opacity-95"
            >
              {saveMutation.isPending
                ? isTa
                  ? 'சேமிக்கிறது...'
                  : 'Saving...'
                : isTa
                  ? 'பதிப்பை உருவாக்கு'
                  : 'Create Checkpoint'}
            </button>
          </form>

          <div className="lg:col-span-2 rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-4">
            <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
              <History className="w-4 h-4 text-brand" />
              {isTa ? 'சேமிக்கப்பட்ட சுயவிவரப் பதிப்புகள்' : 'Saved Resume Versions'}
            </h2>

            {isLoading ? (
              <div className="h-44 animate-pulse rounded-[14px] bg-bg" />
            ) : (data?.versions ?? []).length === 0 ? (
              <div className="py-4 flex flex-col items-start gap-3">
                <p className="text-sm text-ink-muted">
                  {isTa
                    ? 'இன்னும் பதிப்புகள் சேமிக்கப்படவில்லை. இடதுபுறத்தில் உங்கள் முதல் பதிப்பை உருவாக்கவும்.'
                    : 'No versions saved yet. Create your first checkpoint on the left.'}
                </p>
                <EmptyPdfButton
                  title="Resume Version History Sheet"
                  subtitle="Blank printable resume checkpoint log PDF"
                  filename="EduPartner_Resume_Versions_Template"
                  fields={['Student Name', 'Target Role', 'Version', 'Date']}
                />
              </div>
            ) : (
              <div className="space-y-3">
                {(data?.versions ?? []).map((v) => (
                  <div key={v.id} className="rounded-[14px] border border-border bg-bg/50 p-4 flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-brand-soft text-brand px-2.5 py-0.5 text-xs font-bold">
                          v{v.versionNumber}
                        </span>
                        <span className="text-sm font-semibold text-ink">{v.label}</span>
                        {typeof v.snapshotJson?.atsScore === 'number' && (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            ATS {v.snapshotJson.atsScore}%
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted">{v.note} · {new Date(v.createdAt).toLocaleString()}</p>
                      {Array.isArray(v.snapshotJson?.skillsJson) && (
                        <p className="text-[11px] text-ink-muted">
                          {isTa ? 'திறன்கள்' : 'Skills'}: {v.snapshotJson.skillsJson.join(', ')}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => restoreMutation.mutate(v.id)}
                      disabled={restoreMutation.isPending}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-brand-soft"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {isTa ? 'மீட்டெடு' : 'Restore'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
