import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Icon } from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { STAFF_MEMBERS } from '../data/initialData';
import { UI_TEXT } from '../data/translations';
import type { StaffMember } from '../types';

interface ApiStaffRow {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  designation: string;
  departmentCode: string;
  departmentName: string;
  officeHours: string;
  room: string;
  availability: string;
  teachingLoadHrs: number;
}

function toStaffMember(row: ApiStaffRow): StaffMember {
  const parts = row.fullName.replace(/^Dr\.\s*|^Prof\.\s*/i, '').trim().split(/\s+/);
  const initials = parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  const availabilityLabel: StaffMember['availability'] =
    row.availability === 'in_class' ? 'In Class' : 'Available';
  return {
    id: row.employeeCode,
    initials: initials || 'FC',
    name: row.fullName,
    roleLine: `${row.designation} · ${row.departmentCode}`,
    department: (['CSE', 'ECE', 'IT'].includes(row.departmentCode)
      ? row.departmentCode
      : 'CSE') as StaffMember['department'],
    subject: row.departmentName,
    availability: availabilityLabel,
    officeHours: row.officeHours,
    room: row.room,
    email: row.email,
  };
}

export function StaffDirectory() {
  const { t: ti } = useTranslation();
  const { language, searchQuery, setModal } = useApp();
  const { appUser } = useAuth();
  const t = UI_TEXT[language];
  const isTa = language === 'ta';
  const [dept, setDept] = useState<'all' | 'CSE' | 'ECE' | 'IT'>('all');

  const query = useQuery({
    queryKey: ['campus-staff', dept, searchQuery, appUser?.uid ?? 'anon'],
    enabled: Boolean(appUser),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dept !== 'all') params.set('department', dept);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      const res = await authFetch(`/api/v1/campus/staff?${params.toString()}`);
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error?.message || 'Unable to load staff directory.');
      }
      return (await res.json()) as { items: ApiStaffRow[]; total: number };
    },
  });

  const liveStaff = query.data?.items.map(toStaffMember);
  const staff = appUser
    ? liveStaff ?? []
    : STAFF_MEMBERS.filter((m) => {
        const matchesDept = dept === 'all' || m.department === dept;
        const matchesSearch =
          !searchQuery.trim() ||
          m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.department.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesDept && matchesSearch;
      });

  return (
    <>
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-base">
        <div className="flex flex-col gap-xs">
          <h1 className="font-display text-display-lg text-light-on-background dark:text-dark-on-background">
            {t.staffTitle}
          </h1>
          <p className="font-body text-body-md text-light-muted dark:text-dark-muted">
            {t.staffSub}
          </p>
        </div>
        <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm whitespace-nowrap self-start sm:self-auto">
          <Icon name={appUser ? 'verified' : 'badge'} className="text-body-sm" />
          <span>
            {appUser
              ? isTa
                ? `${query.data?.total ?? staff.length} செயல்பாட்டு ஆசிரியர்கள்`
                : `${query.data?.total ?? staff.length} Active Staff`
              : isTa
                ? 'முன்னோட்ட பட்டியல்'
                : 'Preview Directory'}
          </span>
        </span>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-xl">
        <article className="rounded-card bg-tile-lavender text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'மொத்த ஆசிரியர்கள்' : 'Total Staff'}</span>
            <Icon name="groups" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {appUser ? query.data?.total ?? '—' : 148}
          </span>
          <span className="font-body text-body-sm">
            {isTa ? '4 துறைகள் இணைக்கப்பட்டுள்ளன' : '4 seeded departments'}
          </span>
        </article>
        <article className="rounded-card bg-tile-mint text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'இன்று வளாகத்தில்' : 'On Campus Today'}</span>
            <Icon name="verified" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {staff.filter((m) => m.availability === 'Available').length}
          </span>
          <span className="font-body text-body-sm">
            {isTa ? 'வழிகாட்டுதலுக்கு கிடைப்பவர்கள்' : 'Available for mentoring'}
          </span>
        </article>
        <article className="rounded-card bg-tile-sky text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'மாணவர் ஆலோசகர்கள்' : 'Student Advisors'}</span>
            <Icon name="support_agent" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">42</span>
          <span className="font-body text-body-sm">
            {isTa ? '1:18 வழிகாட்டி விகிதம்' : '1:18 mentor ratio'}
          </span>
        </article>
        <article className="rounded-card bg-tile-peach text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'திறந்த ஆலோசனை நேரம்' : 'Office Hours Open'}</span>
            <Icon name="schedule" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">24</span>
          <span className="font-body text-body-sm">
            {isTa ? 'இன்று கிடைக்கும் நேரங்கள்' : 'Slots available today'}
          </span>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <article className="lg:col-span-8 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
          <header className="flex flex-wrap items-center justify-between gap-sm">
            <h2 className="font-headline text-headline-md">
              {isTa ? 'ஆசிரியர்கள் & ஆய்வக ஊழியர்கள்' : 'Faculty & Lab Staff'}
            </h2>
            <div className="flex items-center gap-xs p-1 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border">
              {(['all', 'CSE', 'ECE', 'IT'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setDept(tab)}
                  className={`px-md py-xs rounded-full font-label text-label-sm ${
                    dept === tab
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-subtle dark:text-dark-on-surface-subtle'
                  }`}
                >
                  {tab === 'all' ? (isTa ? 'அனைத்தும்' : 'All') : tab}
                </button>
              ))}
            </div>
          </header>

          {appUser && query.isLoading && (
            <div className="py-xl text-center font-body text-body-md text-light-muted dark:text-dark-muted">
              {ti('loading')}
            </div>
          )}

          {appUser && query.isError && (
            <div className="rounded-input border border-light-error/40 bg-light-error/10 text-light-error px-md py-md flex items-center justify-between gap-sm font-body text-body-sm">
              <span>{ti('errorStaff')}</span>
              <button
                type="button"
                onClick={() => query.refetch()}
                className="font-label text-label-sm underline"
              >
                {isTa ? 'மீண்டும் முயற்சி செய்' : 'Retry'}
              </button>
            </div>
          )}

          {(!appUser || (!query.isLoading && !query.isError)) && staff.length === 0 ? (
            <div className="py-xl text-center font-body text-body-md text-light-muted dark:text-dark-muted">
              {ti('emptyStaff')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-border dark:border-dark-border text-light-muted dark:text-dark-muted font-label text-label-sm">
                    <th className="py-sm pr-md">{isTa ? 'ஆசிரியர்' : 'Staff Member'}</th>
                    <th className="hidden sm:table-cell py-sm pr-md">{isTa ? 'இடம் / துறை' : 'Location / Subject'}</th>
                    <th className="py-sm text-right">{isTa ? 'இருப்பு நிலை' : 'Availability'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border font-body text-body-md">
                  {staff.map((m) => (
                    <tr
                      key={m.id}
                      onClick={() => setModal({ type: 'staff-contact', staffMember: m })}
                      className="cursor-pointer hover:bg-light-surface-subtle/60 dark:hover:bg-dark-surface-subtle/50 transition-colors"
                    >
                      <td className="py-md pr-md">
                        <div className="flex items-center gap-md">
                          <div className="w-10 h-10 rounded-full bg-tile-lavender text-on-tile flex items-center justify-center font-label text-label-sm shrink-0">
                            {m.initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-label text-label-lg">{m.name}</span>
                            <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                              {m.roleLine}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="hidden sm:table-cell py-md pr-md">{m.subject}</td>
                      <td className="py-md text-right">
                        <span
                          className={`inline-flex items-center gap-xs whitespace-nowrap px-sm py-xs rounded-full font-label text-label-sm ${
                            m.availability === 'In Class'
                              ? 'bg-light-warning text-light-on-warning dark:bg-dark-warning dark:text-dark-on-warning'
                              : 'bg-light-success text-light-on-success dark:bg-dark-success dark:text-dark-on-success'
                          }`}
                        >
                          <Icon
                            name={m.availability === 'In Class' ? 'schedule' : 'check_circle'}
                            className="text-body-sm"
                          />
                          <span>
                            {isTa
                              ? m.availability === 'In Class'
                                ? 'வகுப்பில் உள்ளார்'
                                : 'கிடைக்கிறார்'
                              : m.availability}
                          </span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <div className="lg:col-span-4 flex flex-col gap-xl">
          <article className="rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
            <h2 className="font-headline text-headline-md">
              {isTa ? 'வாராந்திர கற்பித்தல் சுமை' : 'Weekly Teaching Load'}
            </h2>
            <div className="flex flex-col gap-md">
              {[
                { label: isTa ? 'CSE துறை சராசரி' : 'CSE Dept Avg', val: isTa ? '16 மணி / வாரம்' : '16 hrs / wk', pct: 80 },
                { label: isTa ? 'IT துறை சராசரி' : 'IT Dept Avg', val: isTa ? '15 மணி / வாரம்' : '15 hrs / wk', pct: 74 },
                { label: isTa ? 'ECE துறை சராசரி' : 'ECE Dept Avg', val: isTa ? '14 மணி / வாரம்' : '14 hrs / wk', pct: 68 },
              ].map((row) => (
                <div key={row.label} className="flex flex-col gap-xs">
                  <div className="flex justify-between font-label text-label-sm">
                    <span>{row.label}</span>
                    <span className="tabular-nums">{row.val}</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full bg-light-primary dark:bg-dark-primary"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-card bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-lg flex items-start gap-md">
            <Icon name="auto_awesome" className="text-headline-md text-light-primary dark:text-dark-primary shrink-0" />
            <div className="flex flex-col gap-xs">
              <span className="font-title text-title-md">
                {isTa ? 'AI அட்டவணை குறிப்பு' : 'AI Schedule Note'}
              </span>
              <p className="font-body text-body-sm text-pretty">
                {isTa ? (
                  <>
                    CS304 ஆய்வகக் கண்காணிப்பை 2 ஆசிரியர்களுக்குப் பகிர்வது தேர்வு வார நேரத்தைச் சமமாக வைத்திருக்கும்.{' '}
                    <em>மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல.</em>
                  </>
                ) : (
                  <>
                    Balancing CS304 lab proctoring across 2 instructors keeps exam-week hours even.{' '}
                    <em>Estimate, not a guarantee.</em>
                  </>
                )}
              </p>
            </div>
          </article>
        </div>
      </div>
    </>
  );
}
