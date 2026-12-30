import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Briefcase, CheckCircle2, Calendar, Sparkles, ArrowRight, ClipboardCheck, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

interface DriveItem {
  id: number;
  company: string;
  roleTitle: string;
  packageLpa: string;
  minCgpa: number;
  requiredSkillsJson: string[];
  driveDate: string;
  eligible: boolean;
  matchScore: number;
  applied: boolean;
  applicationStatus: string | null;
  appliedAt?: string | null;
}

interface PlacementResponse {
  studentCgpa: number;
  resumeAtsScore: number;
  studentSkills: string[];
  items: DriveItem[];
}

type DriveFilter = 'all' | 'open' | 'applied';

export const PlacementHub: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { navigate, language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<DriveFilter>('all');

  const { data, isLoading } = useQuery<PlacementResponse>({
    queryKey: ['placement', 'drives'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/placement/drives');
      if (!res.ok) throw new Error('Unable to load placement drives');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const applyMutation = useMutation({
    mutationFn: async (driveId: number) => {
      const res = await authFetch(`/api/v1/placement/drives/${driveId}/apply`, { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          json?.error?.message ||
            json?.message ||
            (isTa ? 'விண்ணப்பத்தைச் சமர்ப்பிக்க முடியவில்லை.' : 'Unable to submit application.')
        );
      }
      return json;
    },
    onSuccess: () => {
      setNotice(
        isTa
          ? 'விண்ணப்பம் சமர்ப்பிக்கப்பட்டது! கீழே உள்ள "விண்ணப்பித்த நிறுவனங்கள்" பட்டியலில் சேர்க்கப்பட்டுள்ளது.'
          : 'Application submitted! It now appears in your Applied Drives list below.'
      );
      queryClient.invalidateQueries({ queryKey: ['placement', 'drives'] });
      setTimeout(() => setNotice(null), 4000);
    },
    onError: (err: Error) => {
      setNotice(err.message);
      setTimeout(() => setNotice(null), 4000);
    },
  });

  const formatAppStatus = (status: string | null) => {
    const normalized = (status || 'applied').toLowerCase();
    if (!isTa) {
      if (normalized === 'shortlisted') return 'Shortlisted';
      if (normalized === 'withdrawn') return 'Withdrawn';
      return 'Applied';
    }
    if (normalized === 'shortlisted') return 'குறும்பட்டியல்';
    if (normalized === 'withdrawn') return 'திரும்பப் பெறப்பட்டது';
    return 'விண்ணப்பிக்கப்பட்டது';
  };

  const formatAppliedDate = (iso?: string | null) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString(isTa ? 'ta-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const allDrives = data?.items ?? [];
  const appliedDrives = [...allDrives.filter((d) => d.applied)].sort((a, b) => {
    const ta = a.appliedAt ? new Date(a.appliedAt).getTime() : 0;
    const tb = b.appliedAt ? new Date(b.appliedAt).getTime() : 0;
    return tb - ta;
  });
  const openDrives = allDrives.filter((d) => !d.applied);

  const visibleDrives =
    filter === 'applied' ? appliedDrives : filter === 'open' ? openDrives : allDrives;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">
            {isTa ? 'வேலைவாய்ப்பு மையம்' : 'Placement Hub'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isTa
              ? 'வளாகத் தேர்வு வாய்ப்புகள், தகுதி, திறன் பொருத்தம் மற்றும் நீங்கள் விண்ணப்பித்த நிறுவனங்களை ஒரே இடத்தில் பாருங்கள்.'
              : 'Track upcoming campus drives, eligibility, skill match estimates, and your submitted applications.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('resume')}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-soft transition"
        >
          {isTa ? 'விண்ணப்பத்தைத் திற' : 'Open Resume Builder'}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {notice && (
        <div className="rounded-[14px] border border-brand/30 bg-brand-soft px-4 py-3 text-xs font-semibold text-brand">
          {notice}
        </div>
      )}

      {!isAuthenticated ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center text-sm text-ink-muted">
          {isTa
            ? 'தனிப்பயன் தகுதி, திறன் பொருத்தம் மற்றும் வளாகத் தேர்வுகளுக்கு விண்ணப்பிக்க உள்நுழையவும்.'
            : 'Sign in to see personalized eligibility, skill match estimates, and apply to campus drives.'}
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-48 animate-pulse rounded-[20px] bg-surface border border-border" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'தற்போதைய CGPA' : 'Current CGPA'}
              </p>
              <p className="font-display text-3xl font-bold text-brand mt-1">{data?.studentCgpa.toFixed(2)}</p>
              <p className="text-xs text-ink-muted mt-1">
                {isTa ? 'தகுதிச் சரிபார்ப்புக்குப் பயன்படுகிறது' : 'Used for drive eligibility checks'}
              </p>
            </div>
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'சுயவிவர ATS தயார்நிலை' : 'Resume ATS Readiness'}
              </p>
              <p className="font-display text-3xl font-bold text-ink mt-1">{data?.resumeAtsScore}%</p>
              <p className="text-xs text-ink-muted mt-1">
                {isTa ? 'சுயவிவர உருவாக்கியிலிருந்து ஒத்திசைவு' : 'Synced from Resume Builder'}
              </p>
            </div>
            <div className="rounded-[20px] bg-surface border border-border p-5">
              <p className="text-xs uppercase font-semibold text-ink-muted">
                {isTa ? 'பட்டியலிட்ட திறன்கள்' : 'Listed Skills'}
              </p>
              <p className="font-display text-3xl font-bold text-ink mt-1">{data?.studentSkills.length ?? 0}</p>
              <p className="text-xs text-ink-muted mt-1">
                {isTa ? 'மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல' : 'Estimate, not a guarantee'}
              </p>
            </div>
            <div className="rounded-[20px] bg-surface border border-emerald-200 dark:border-emerald-900/60 p-5">
              <p className="text-xs uppercase font-semibold text-emerald-700 dark:text-emerald-300">
                {isTa ? 'விண்ணப்பித்தவை' : 'Applied Drives'}
              </p>
              <p className="font-display text-3xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                {appliedDrives.length}
              </p>
              <p className="text-xs text-ink-muted mt-1">
                {isTa
                  ? `மொத்தம் ${allDrives.length} வாய்ப்புகளில்`
                  : `Out of ${allDrives.length} campus drives`}
              </p>
            </div>
          </div>

          {/* Dedicated Separate List of Applied Drives */}
          <section className="rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="rounded-[12px] bg-emerald-100 dark:bg-emerald-900/40 p-2 text-emerald-700 dark:text-emerald-300">
                  <ClipboardCheck className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    {isTa ? 'விண்ணப்பித்த நிறுவனங்கள்' : 'Applied Drives'}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {isTa
                      ? 'நீங்கள் இதுவரை விண்ணப்பித்த அனைத்து வளாகத் தேர்வுகளும் இங்கே தனியாகப் பட்டியலிடப்பட்டுள்ளன.'
                      : 'A dedicated list of all campus drives you have applied to.'}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 px-3 py-1 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isTa ? `${appliedDrives.length} விண்ணப்பங்கள்` : `${appliedDrives.length} submitted`}
              </span>
            </div>

            {appliedDrives.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-border bg-bg/50 px-5 py-6 text-center text-xs text-ink-muted">
                {isTa
                  ? 'நீங்கள் இன்னும் எந்த நிறுவனத்திற்கும் விண்ணப்பிக்கவில்லை. கீழே உள்ள தகுதியான வாய்ப்புகளைப் பார்த்து விண்ணப்பிக்கவும்.'
                  : 'You have not applied to any campus drives yet. Pick an eligible drive below to submit your first application.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-ink-muted">
                      <th className="py-2.5 pr-4">{isTa ? 'நிறுவனம் & பணி' : 'Company & Role'}</th>
                      <th className="py-2.5 pr-4">{isTa ? 'சம்பளம்' : 'Package'}</th>
                      <th className="py-2.5 pr-4">{isTa ? 'தேர்வு தேதி' : 'Drive Date'}</th>
                      <th className="py-2.5 pr-4">{isTa ? 'விண்ணப்பித்த தேதி' : 'Applied On'}</th>
                      <th className="py-2.5 pr-4">{isTa ? 'பொருத்தம்' : 'Match'}</th>
                      <th className="py-2.5 text-right">{isTa ? 'நிலை' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {appliedDrives.map((drive) => {
                      const appliedDateStr = formatAppliedDate(drive.appliedAt);
                      const statusKey = (drive.applicationStatus || 'applied').toLowerCase();
                      return (
                        <tr key={drive.id} className="hover:bg-bg/50 transition-colors">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-ink">{drive.company}</p>
                            <p className="text-xs text-ink-muted">{drive.roleTitle}</p>
                          </td>
                          <td className="py-3 pr-4 font-semibold text-brand whitespace-nowrap">
                            {drive.packageLpa}
                          </td>
                          <td className="py-3 pr-4 text-xs text-ink-muted whitespace-nowrap">
                            {drive.driveDate}
                          </td>
                          <td className="py-3 pr-4 text-xs text-ink-muted whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {appliedDateStr || (isTa ? 'சமீபத்தில்' : 'Submitted')}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold text-ink whitespace-nowrap">
                            {drive.matchScore}%
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                statusKey === 'shortlisted'
                                  ? 'bg-brand-soft text-brand'
                                  : statusKey === 'withdrawn'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {formatAppStatus(drive.applicationStatus)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* All Campus Drives with Filter Tabs */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-ink">
                {isTa ? 'வளாகத் தேர்வு வாய்ப்புகள்' : 'Campus Drives'}
              </h2>
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-surface border border-border p-1">
                {(
                  [
                    { id: 'all', label: isTa ? `அனைத்தும் (${allDrives.length})` : `All (${allDrives.length})` },
                    { id: 'open', label: isTa ? `விண்ணப்பிக்காதவை (${openDrives.length})` : `Not Applied (${openDrives.length})` },
                    { id: 'applied', label: isTa ? `விண்ணப்பித்தவை (${appliedDrives.length})` : `Applied (${appliedDrives.length})` },
                  ] as Array<{ id: DriveFilter; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      filter === tab.id
                        ? 'bg-brand text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {visibleDrives.length === 0 ? (
              <div className="rounded-[20px] bg-surface border border-border p-8 text-center text-xs text-ink-muted">
                {filter === 'applied'
                  ? isTa
                    ? 'இன்னும் விண்ணப்பித்த வாய்ப்புகள் இல்லை.'
                    : 'No applied drives yet.'
                  : filter === 'open'
                    ? isTa
                      ? 'அனைத்து வாய்ப்புகளுக்கும் நீங்கள் ஏற்கனவே விண்ணப்பித்துவிட்டீர்கள்.'
                      : 'You have already applied to all listed drives.'
                    : isTa
                      ? 'தற்போது வளாகத் தேர்வு வாய்ப்புகள் எதுவும் இல்லை.'
                      : 'No campus drives available right now.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleDrives.map((drive) => (
                  <div key={drive.id} className="rounded-[20px] bg-surface border border-border p-6 shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="inline-flex items-center gap-2">
                          <span className="rounded-[10px] bg-brand-soft p-2 text-brand">
                            <Briefcase className="w-4 h-4" />
                          </span>
                          <div>
                            <h3 className="font-display text-base font-bold text-ink">{drive.company}</h3>
                            <p className="text-xs text-ink-muted">{drive.roleTitle}</p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-brand">{drive.packageLpa}</span>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                            drive.eligible
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {drive.eligible
                            ? isTa
                              ? `தகுதியானது (≥ ${drive.minCgpa})`
                              : `Eligible (≥ ${drive.minCgpa})`
                            : isTa
                              ? `குறைந்தபட்ச CGPA ${drive.minCgpa}`
                              : `Min CGPA ${drive.minCgpa}`}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft text-brand px-2.5 py-0.5 font-semibold">
                          <Sparkles className="w-3 h-3" />
                          {drive.matchScore}% {isTa ? 'பொருத்தம்' : 'match est.'}
                        </span>
                      </div>

                      <div className="mt-3 text-xs text-ink-muted flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {isTa ? 'தேர்வு தேதி:' : 'Drive date:'} {drive.driveDate}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {drive.requiredSkillsJson.map((sk) => (
                          <span key={sk} className="rounded-md bg-bg border border-border px-2 py-0.5 text-[11px] font-medium text-ink">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5">
                      {drive.applied ? (
                        <button
                          type="button"
                          disabled
                          className="w-full rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 py-2.5 text-xs font-semibold"
                        >
                          {formatAppStatus(drive.applicationStatus)}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!drive.eligible || applyMutation.isPending}
                          onClick={() => applyMutation.mutate(drive.id)}
                          className="w-full rounded-full bg-brand text-white py-2.5 text-xs font-semibold hover:opacity-95 transition disabled:opacity-50"
                        >
                          {drive.eligible
                            ? isTa
                              ? 'இப்போது விண்ணப்பி'
                              : 'Apply Now'
                            : isTa
                              ? 'CGPA-ஐ உயர்த்துங்கள்'
                              : 'Keep Building CGPA'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
