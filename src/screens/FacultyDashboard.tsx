import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Send,
  Edit3,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

interface FacultyDashboardPayload {
  cohort: Array<{
    id: number;
    rollNo: string;
    fullName: string;
    cgpa: number;
    attendancePct: number;
    semester: number;
    section: string;
    supportLevel: string;
  }>;
  courses: Array<{ id: number; code: string; title: string; syllabusPct: number }>;
  recentRecords: Array<{
    id: number;
    studentName: string;
    rollNo: string;
    courseCode: string;
    status: string;
    method: string;
    checkedInAt: string;
  }>;
  studentsNeedingSupport: number;
}

export const FacultyDashboard: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { language } = useApp();
  const isTa = language === 'ta';
  const queryClient = useQueryClient();
  const canAccess = isAuthenticated && (user?.role === 'faculty' || user?.role === 'admin');

  const [courseCode, setCourseCode] = useState('CS301');
  const [recapTitle, setRecapTitle] = useState('');
  const [recapSummary, setRecapSummary] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const [editingRecordId, setEditingRecordId] = useState<number | null>(null);
  const [editStatus, setEditStatus] = useState<'present' | 'late' | 'absent' | 'excused'>('present');
  const [editReason, setEditReason] = useState('');

  const { data, isLoading } = useQuery<FacultyDashboardPayload>({
    queryKey: ['faculty', 'dashboard'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/faculty/dashboard');
      if (!res.ok) throw new Error('Unable to load faculty dashboard');
      return res.json();
    },
    enabled: canAccess,
  });

  const recapMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/faculty/recap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseCode, title: recapTitle, summary: recapSummary }),
      });
      if (!res.ok) throw new Error('Unable to publish recap');
      return res.json();
    },
    onSuccess: () => {
      setRecapTitle('');
      setRecapSummary('');
      setNotice(
        isTa
          ? 'வகுப்புச் சுருக்கம் குறிப்புகள் & நேரடி இணைப்புகள் பக்கத்தில் வெளியிடப்பட்டது.'
          : 'Class recap published to Notes & Direct Links.'
      );
    },
  });

  const correctMutation = useMutation({
    mutationFn: async () => {
      if (!editingRecordId) return;
      const res = await authFetch(`/api/v1/faculty/attendance/${editingRecordId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: editStatus, reason: editReason }),
      });
      if (!res.ok) throw new Error('Unable to save correction');
      return res.json();
    },
    onSuccess: () => {
      setEditingRecordId(null);
      setEditReason('');
      setNotice(
        isTa
          ? 'வருகை திருத்தப்பட்டு தணிக்கைப் பதிவில் சேமிக்கப்பட்டது.'
          : 'Attendance corrected and logged in the audit trail.'
      );
      queryClient.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
    },
  });

  const formatSupportLevel = (level: string) => {
    if (!isTa) return level;
    if (level === 'On Track') return 'சரியான பாதை';
    if (level.toLowerCase().includes('check')) return 'வழிகாட்டுதல் பரிந்துரை';
    if (level.toLowerCase().includes('support')) return 'ஆதரவு தேவை';
    return level;
  };

  const formatAttendanceStatus = (status: string) => {
    if (!isTa) return status;
    const map: Record<string, string> = {
      present: 'வந்தார்',
      late: 'தாமதம்',
      absent: 'வரவில்லை',
      excused: 'விடுப்பு',
    };
    return map[status.toLowerCase()] || status;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-ink">
            {isTa ? 'ஆசிரியர் முகப்பு' : 'Faculty Dashboard'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {isTa
              ? 'வகுப்பு செயல்திறன், பாடத்திட்ட முன்னேற்றம் மற்றும் வகுப்புச் சுருக்கங்கள்.'
              : 'Cohort radar, unit mastery, and quick recap publishing.'}
          </p>
        </div>
        {data && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft border border-border px-3.5 py-1.5 text-xs font-semibold text-brand whitespace-nowrap">
            <Users className="w-3.5 h-3.5 shrink-0" />
            {isTa
              ? `${data.cohort.length} மாணவர்கள் · ${data.studentsNeedingSupport} வழிகாட்டுதல் தேவை`
              : `${data.cohort.length} students · ${data.studentsNeedingSupport} guidance suggested`}
          </span>
        )}
      </div>

      {notice && (
        <div className="rounded-[14px] border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {!canAccess ? (
        <div className="rounded-[20px] bg-surface border border-border p-8 text-center space-y-2">
          <Users className="w-8 h-8 text-brand mx-auto" />
          <p className="text-sm font-semibold text-ink">
            {isTa ? 'ஆசிரியர் அல்லது நிர்வாகி அணுகல் தேவை' : 'Faculty or Administrator access required'}
          </p>
          <p className="text-xs text-ink-muted">
            {isTa
              ? 'மாணவர் குழு தகவல்களை நிர்வகிக்க ஆசிரியர் அல்லது நிர்வாகி தளத்தைத் தேர்ந்தெடுக்கவும்.'
              : 'Switch to a faculty or admin portal to manage cohort insights and class recaps.'}
          </p>
        </div>
      ) : isLoading ? (
        <div className="h-64 animate-pulse rounded-[20px] bg-surface border border-border" />
      ) : (
        <>
          <div className="w-full min-w-0 rounded-[20px] bg-surface border border-border p-5 sm:p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink mb-4">
              {isTa ? 'மாணவர் குழு நிலை' : 'Cohort Radar'}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase text-ink-muted">
                    <th className="py-2 pr-3">{isTa ? 'மாணவர்' : 'Student'}</th>
                    <th className="py-2 pr-3">{isTa ? 'பதிவு எண்' : 'Roll No'}</th>
                    <th className="py-2 pr-3">CGPA</th>
                    <th className="py-2 pr-3">{isTa ? 'வருகை' : 'Attendance'}</th>
                    <th className="py-2">{isTa ? 'வழிகாட்டுதல்' : 'Guidance'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {(data?.cohort ?? []).map((st) => {
                    const needsGuidance = st.supportLevel !== 'On Track';
                    return (
                      <tr key={st.id}>
                        <td className="py-3 pr-3 font-semibold text-ink">{st.fullName}</td>
                        <td className="py-3 pr-3 text-xs text-ink-muted">{st.rollNo}</td>
                        <td className="py-3 pr-3 font-medium text-ink">{st.cgpa.toFixed(2)}</td>
                        <td className="py-3 pr-3 text-ink-muted">{st.attendancePct.toFixed(1)}%</td>
                        <td className="py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              needsGuidance
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                            }`}
                          >
                            {needsGuidance ? <AlertTriangle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                            {formatSupportLevel(st.supportLevel)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-6">
              <h3 className="font-display text-sm font-bold text-ink mb-3">
                {isTa ? 'பாடப்பிரிவு முன்னேற்றம் (பாடத்திட்ட நிறைவு)' : 'Unit Mastery (Syllabus Completion)'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(data?.courses ?? []).map((c) => (
                  <div key={c.id} className="rounded-[12px] border border-border bg-bg/60 p-3">
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span className="text-ink">{c.code} · {c.title}</span>
                      <span className="text-brand">{c.syllabusPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-border overflow-hidden">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${c.syllabusPct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                recapMutation.mutate();
              }}
              className="rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
                  <Send className="w-4 h-4 text-brand" />
                  {isTa ? 'வகுப்புச் சுருக்கக் குறிப்பை வெளியிடு' : 'Publish Class Recap Note'}
                </h2>
                <select
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  className="rounded-[12px] border border-border bg-bg px-2.5 py-1.5 text-xs font-semibold text-ink"
                >
                  {(data?.courses ?? []).map((c) => (
                    <option key={c.id} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                minLength={3}
                placeholder={isTa ? 'சுருக்கத் தலைப்பு (எ.கா. அலகு 3 சுருக்கம் — மரங்கள்)' : 'Recap title (e.g. Unit 3 Summary — Trees)'}
                value={recapTitle}
                onChange={(e) => setRecapTitle(e.target.value)}
                className="w-full rounded-[12px] border border-border bg-bg px-3 py-2 text-sm text-ink"
              />
              <textarea
                required
                minLength={5}
                rows={3}
                placeholder={isTa ? 'முக்கியக் கருத்துகள் மற்றும் பயிற்சிக் கேள்விகள்...' : 'Key takeaways and recommended practice questions...'}
                value={recapSummary}
                onChange={(e) => setRecapSummary(e.target.value)}
                className="w-full rounded-[12px] border border-border bg-bg p-3 text-sm text-ink"
              />
              <button
                type="submit"
                disabled={recapMutation.isPending}
                className="rounded-full bg-brand text-white px-5 py-2 text-xs font-semibold hover:opacity-95"
              >
                {recapMutation.isPending
                  ? isTa ? 'வெளியிடுகிறது...' : 'Publishing...'
                  : isTa ? `${courseCode} பாடத்தில் வெளியிடு` : `Publish to ${courseCode}`}
              </button>
            </form>

            <div className="rounded-[20px] bg-surface border border-border p-6 shadow-sm space-y-3">
              <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-brand" />
                {isTa ? 'சமீபத்திய வருகை & கைமுறை திருத்தங்கள்' : 'Recent Attendance & Manual Corrections'}
              </h2>
              {(data?.recentRecords ?? []).length === 0 ? (
                <p className="text-xs text-ink-muted">
                  {isTa ? 'சமீபத்திய வருகைப் பதிவுகள் இங்கே தோன்றும்.' : 'Recent attendance records will appear here.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {(data?.recentRecords ?? []).map((r) => (
                    <div key={r.id} className="rounded-[12px] border border-border bg-bg/50 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-ink">{r.studentName} ({r.rollNo})</p>
                        <p className="text-ink-muted">{r.courseCode} · {formatAttendanceStatus(r.status)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecordId(r.id);
                          setEditStatus(r.status as 'present' | 'late' | 'absent' | 'excused');
                        }}
                        className="rounded-full border border-border bg-surface px-3 py-1 font-semibold text-ink hover:bg-brand-soft"
                      >
                        {isTa ? 'திருத்து' : 'Edit'}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {editingRecordId !== null && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    correctMutation.mutate();
                  }}
                  className="rounded-[14px] border border-brand/30 bg-brand-soft/60 p-3 space-y-2"
                >
                  <p className="text-xs font-bold text-brand">
                    {isTa ? `தணிக்கைத் திருத்தம் · பதிவு #${editingRecordId}` : `Audit Correction · Record #${editingRecordId}`}
                  </p>
                  <div className="flex gap-2">
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as 'present' | 'late' | 'absent' | 'excused')}
                      className="rounded-[10px] border border-border bg-surface px-2 py-1.5 text-xs text-ink"
                    >
                      <option value="present">{isTa ? 'வந்தார்' : 'Present'}</option>
                      <option value="late">{isTa ? 'தாமதம்' : 'Late'}</option>
                      <option value="excused">{isTa ? 'விடுப்பு' : 'Excused'}</option>
                      <option value="absent">{isTa ? 'வரவில்லை' : 'Absent'}</option>
                    </select>
                    <input
                      required
                      minLength={3}
                      placeholder={isTa ? 'தணிக்கைப் பதிவுக்கான காரணம்' : 'Required reason for audit log'}
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      className="flex-1 rounded-[10px] border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setEditingRecordId(null)} className="text-xs text-ink-muted px-2">
                      {isTa ? 'ரத்து' : 'Cancel'}
                    </button>
                    <button type="submit" className="rounded-full bg-brand text-white px-3.5 py-1 text-xs font-semibold">
                      {isTa ? 'சேமி & பதிவு செய்' : 'Save & Log'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
