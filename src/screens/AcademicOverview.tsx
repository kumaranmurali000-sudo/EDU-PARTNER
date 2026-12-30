import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { UI_TEXT } from '../data/translations';

interface AcademicPayload {
  cgpa: number;
  previousGpa: number;
  semester: number;
  totalCredits: number;
  coreCount: number;
  electiveCount: number;
  items: Array<{
    code: string;
    title: string;
    credits: number;
    semester: number;
    facultyName: string;
    internalScore: number;
    maxInternal: number;
    quizAvg: number;
    labScore: number;
    gradeEstimate: string;
    attendancePct: number;
    syllabusPct: number;
    isElective: boolean;
    onTrack: boolean;
  }>;
}

const PREVIEW_SEM6: AcademicPayload = {
  cgpa: 8.64,
  previousGpa: 8.51,
  semester: 6,
  totalCredits: 17,
  coreCount: 4,
  electiveCount: 1,
  items: [
    { code: 'CS301', title: 'Data Structures & Algorithms', credits: 4, semester: 6, facultyName: 'Dr. Ramesh Nair', internalScore: 45, maxInternal: 50, quizAvg: 91, labScore: 19, gradeEstimate: 'O', attendancePct: 94, syllabusPct: 82, isElective: false, onTrack: true },
    { code: 'CS304', title: 'Operating Systems', credits: 4, semester: 6, facultyName: 'Arun Prasad', internalScore: 40, maxInternal: 50, quizAvg: 84, labScore: 17, gradeEstimate: 'A+', attendancePct: 91, syllabusPct: 74, isElective: false, onTrack: true },
    { code: 'CS307', title: 'Computer Networks', credits: 3, semester: 6, facultyName: 'Dr. Meera Devi', internalScore: 38, maxInternal: 50, quizAvg: 79, labScore: 16, gradeEstimate: 'A', attendancePct: 88, syllabusPct: 68, isElective: false, onTrack: false },
    { code: 'MA302', title: 'Linear Algebra & Discrete Math', credits: 3, semester: 6, facultyName: 'Prof. Kavitha M.', internalScore: 47, maxInternal: 50, quizAvg: 94, labScore: 20, gradeEstimate: 'O', attendancePct: 96, syllabusPct: 90, isElective: false, onTrack: true },
    { code: 'CS312', title: 'Cloud Computing Foundations', credits: 3, semester: 6, facultyName: 'Arun Prasad', internalScore: 42, maxInternal: 50, quizAvg: 88, labScore: 18, gradeEstimate: 'A+', attendancePct: 92, syllabusPct: 78, isElective: true, onTrack: true },
  ],
};

const PREVIEW_SEM5 = [
  { code: 'CS201', title: 'Database Systems', credits: 4, facultyName: 'Dr. Ramesh Nair', internalScore: 48, maxInternal: 50, syllabusPct: 100, onTrack: true },
  { code: 'CS204', title: 'Computer Architecture', credits: 4, facultyName: 'Arun Prasad', internalScore: 44, maxInternal: 50, syllabusPct: 100, onTrack: true },
  { code: 'CS207', title: 'Theory of Computation', credits: 3, facultyName: 'Dr. Sundar V.', internalScore: 42, maxInternal: 50, syllabusPct: 100, onTrack: true },
  { code: 'MA202', title: 'Probability & Statistics', credits: 4, facultyName: 'Prof. Kavitha M.', internalScore: 47, maxInternal: 50, syllabusPct: 100, onTrack: true },
];

export function AcademicOverview() {
  const { language, searchQuery } = useApp();
  const { appUser } = useAuth();
  const t = UI_TEXT[language];
  const [sem, setSem] = useState<'6' | '5'>('6');

  const query = useQuery({
    queryKey: ['academics-courses', appUser?.uid ?? 'anon'],
    enabled: Boolean(appUser),
    queryFn: async () => {
      const res = await authFetch('/api/v1/academics/courses');
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error?.message || 'Unable to load courses.');
      }
      return (await res.json()) as AcademicPayload;
    },
  });

  const live = appUser ? query.data ?? null : PREVIEW_SEM6;
  const activeItems = sem === '6' ? live?.items ?? [] : PREVIEW_SEM5;
  const isTa = language === 'ta';

  const list = activeItems.filter(
    (c) =>
      !searchQuery.trim() ||
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.facultyName.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <>
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-base">
        <div className="flex flex-col gap-xs">
          <h1 className="font-display text-display-lg text-light-on-background dark:text-dark-on-background">
            {t.academicTitle}
          </h1>
          <p className="font-body text-body-md text-light-muted dark:text-dark-muted">
            {t.academicSub}
          </p>
        </div>

        <div className="flex items-center gap-xs p-1 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border self-start">
          {(['6', '5'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSem(s)}
              className={`px-md py-xs rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                sem === s
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-subtle dark:text-dark-on-surface-subtle'
              }`}
            >
              {isTa ? `பருவம் ${s}` : `Sem ${s}`}
            </button>
          ))}
        </div>
      </section>

      {appUser && query.isLoading && (
        <div className="rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl text-center text-light-muted dark:text-dark-muted">
          {isTa ? 'PostgreSQL இலிருந்து பாடங்கள் ஏற்றப்படுகின்றன...' : 'Loading courses from PostgreSQL...'}
        </div>
      )}

      {appUser && query.isError && (
        <div className="rounded-card border border-light-error/40 bg-light-error/10 text-light-error p-lg flex items-center justify-between gap-sm">
          <span className="font-body text-body-sm">
            {isTa ? 'தற்போது பாடங்களை ஏற்ற முடியவில்லை.' : 'Could not load courses right now.'}
          </span>
          <button type="button" onClick={() => query.refetch()} className="font-label text-label-sm underline">
            {isTa ? 'மீண்டும் முயற்சி செய்' : 'Retry'}
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-xl">
        <article className="rounded-card bg-tile-lavender text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">
              {isTa ? 'ஒட்டுமொத்த GPA' : 'Cumulative GPA'}
            </span>
            <Icon name="school" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {sem === '6' ? (live?.cgpa ?? 8.64).toFixed(2) : (live?.previousGpa ?? 8.51).toFixed(2)}
          </span>
          <span className="font-body text-body-sm">
            {isTa ? `10.0 இல் • பருவம் 1–${sem === '6' ? '5' : '4'}` : `Out of 10.0 • Sem 1–${sem === '6' ? '5' : '4'}`}
          </span>
        </article>
        <article className="rounded-card bg-tile-mint text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">
              {isTa ? 'செயல்பாட்டு கிரெடிட்கள்' : 'Active Credits'}
            </span>
            <Icon name="verified" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {sem === '6' ? `${live?.totalCredits ?? 17}` : '15'}
          </span>
          <span className="font-body text-body-sm">
            {sem === '6'
              ? isTa
                ? 'இந்தப் பருவத்தில் பதிவு செய்யப்பட்டது'
                : 'Registered this semester'
              : isTa
                ? 'முந்தைய கிரெடிட்கள் அனைத்தும் முடிந்தது'
                : 'All prior credits cleared'}
          </span>
        </article>
        <article className="rounded-card bg-tile-sky text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">
              {isTa ? 'சேர்ந்த பாடங்கள்' : 'Enrolled Courses'}
            </span>
            <Icon name="menu_book" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {sem === '6' ? (live?.items.length ?? 5) : 4}
          </span>
          <span className="font-body text-body-sm">
            {sem === '6'
              ? isTa
                ? `${live?.coreCount ?? 4} முதன்மை • ${live?.electiveCount ?? 1} விருப்பப் பாடம்`
                : `${live?.coreCount ?? 4} Core • ${live?.electiveCount ?? 1} Elective`
              : isTa
                ? 'மதிப்பெண் சான்று காப்பகம்'
                : 'Transcript archived'}
          </span>
        </article>
        <article className="rounded-card bg-tile-peach text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">
              {isTa ? 'தரவு மூலம்' : 'Data Source'}
            </span>
            <Icon name="storage" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg">
            {appUser && sem === '6' ? (isTa ? 'நேரடி' : 'Live') : isTa ? 'காப்பகம்' : 'Archive'}
          </span>
          <span className="font-body text-body-sm">
            {appUser && sem === '6'
              ? isTa
                ? 'PostgreSQL பதிவுகள்'
                : 'PostgreSQL enrollments'
              : isTa
                ? 'பருவ நிலைப் படம்'
                : 'Semester snapshot'}
          </span>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <article className="lg:col-span-7 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
          <header className="flex flex-wrap items-center justify-between gap-sm">
            <h2 className="font-headline text-headline-md">
              {isTa ? `பருவம் ${sem} பாடங்கள்` : `Semester ${sem} Courses`}
            </h2>
            <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
              B.Tech CSE • 2026-EVEN
            </span>
          </header>

          {list.length === 0 ? (
            <div className="py-xl text-center text-light-muted dark:text-dark-muted font-body text-body-sm">
              {isTa ? 'உங்கள் தேடல் வடிப்பானுக்குப் பொருந்தும் பாடங்கள் இல்லை.' : 'No courses match your search filter.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-border dark:border-dark-border text-light-muted dark:text-dark-muted font-label text-label-sm">
                    <th className="py-sm pr-md">{isTa ? 'பாடம்' : 'Course'}</th>
                    <th className="hidden sm:table-cell py-sm pr-md">{isTa ? 'கிரெடிட்கள்' : 'Credits'}</th>
                    <th className="py-sm pr-md">{isTa ? 'உள்மதிப்பெண்' : 'Internal Score'}</th>
                    <th className="py-sm text-right">{isTa ? 'நிலை' : 'Standing'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border font-body text-body-md">
                  {list.map((c) => (
                    <tr key={c.code}>
                      <td className="py-md pr-md">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg">
                            {c.code} • {c.title}
                          </span>
                          <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                            {c.facultyName}
                          </span>
                        </div>
                      </td>
                      <td className="hidden sm:table-cell py-md pr-md tabular-nums">
                        {c.credits}.0
                      </td>
                      <td className="py-md pr-md tabular-nums whitespace-nowrap">
                        {c.internalScore} / {c.maxInternal}
                      </td>
                      <td className="py-md text-right">
                        <span
                          className={`inline-flex items-center gap-xs whitespace-nowrap px-sm py-xs rounded-full font-label text-label-sm ${
                            c.onTrack
                              ? 'bg-light-success text-light-on-success dark:bg-dark-success dark:text-dark-on-success'
                              : 'bg-light-warning text-light-on-warning dark:bg-dark-warning dark:text-dark-on-warning'
                          }`}
                        >
                          <Icon name={c.onTrack ? 'check_circle' : 'lightbulb'} className="text-body-sm" />
                          <span>
                            {sem === '5'
                              ? isTa
                                ? 'முடிந்தது'
                                : 'Completed'
                              : c.onTrack
                                ? isTa
                                  ? 'சரியான பாதை'
                                  : 'On Track'
                                : isTa
                                  ? 'கவனப் பகுதி'
                                  : 'Focus Area'}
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

        <div className="lg:col-span-5 flex flex-col gap-xl">
          <article className="rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
            <h2 className="font-headline text-headline-md">
              {isTa ? 'பாடத்திட்ட முன்னேற்றம்' : 'Syllabus Progress'}
            </h2>
            <div className="flex flex-col gap-md">
              {list.slice(0, 4).map((c) => (
                <div key={c.code} className="flex flex-col gap-xs">
                  <div className="flex justify-between font-label text-label-sm">
                    <span>
                      {c.code} {c.title}
                    </span>
                    <span className="tabular-nums">{c.syllabusPct}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        c.onTrack
                          ? 'bg-light-primary dark:bg-dark-primary'
                          : 'bg-light-warning dark:bg-dark-warning'
                      }`}
                      style={{ width: `${c.syllabusPct}%` }}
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
                {isTa ? 'AI கல்வி குறிப்பு' : 'AI Academic Note'}
              </span>
              <p className="font-body text-body-sm text-pretty">
                {isTa ? (
                  <>
                    இந்த வாரம் CS307 கணினி வலைப்பின்னலில் நிலையான முன்னேற்றம் அடைவது உங்கள் பருவம் 6 நிலையை வலுப்படுத்தும்.{' '}
                    <em>மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல.</em>
                  </>
                ) : (
                  <>
                    Steady progress on CS307 Computer Networks this week can strengthen your projected
                    Sem 6 standing. <em>Estimate, not a guarantee.</em>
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
