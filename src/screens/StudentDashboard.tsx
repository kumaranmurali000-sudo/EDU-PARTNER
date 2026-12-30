import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Icon } from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { UI_TEXT } from '../data/translations';

interface DashboardPayload {
  student: {
    id: number;
    rollNo: string;
    fullName: string;
    departmentCode: string;
    semester: number;
    section: string;
    cgpa: number;
    previousGpa: number;
    attendancePct: number;
    streakDays: number;
  };
  subjects: Array<{
    courseId: number;
    code: string;
    title: string;
    credits: number;
    facultyName: string;
    internalScore: number;
    maxInternal: number;
    attendancePct: number;
    syllabusPct: number;
    gradeEstimate: string;
    onTrack: boolean;
  }>;
  nextExam: {
    id: number;
    code: string;
    title: string;
    examDate: string;
    startTime: string;
    hall: string;
    seatNo: string;
  } | null;
  prediction: {
    predictedGpa: number;
    rangeLow: number;
    rangeHigh: number;
    confidencePct: number;
    modelVersion: string;
  };
  pendingStudyBlocks: number;
  trend: Array<{ label: string; gpa: number; isEstimate: boolean }>;
}

const PREVIEW_PAYLOAD: DashboardPayload = {
  student: {
    id: 0,
    rollNo: '21CSE048',
    fullName: 'Ananya Krishnan',
    departmentCode: 'CSE',
    semester: 6,
    section: 'A',
    cgpa: 8.64,
    previousGpa: 8.51,
    attendancePct: 92.4,
    streakDays: 12,
  },
  subjects: [
    { courseId: 1, code: 'CS301', title: 'Data Structures & Algorithms', credits: 4, facultyName: 'Dr. Ramesh Nair', internalScore: 45, maxInternal: 50, attendancePct: 94, syllabusPct: 82, gradeEstimate: 'O', onTrack: true },
    { courseId: 2, code: 'CS304', title: 'Operating Systems', credits: 4, facultyName: 'Arun Prasad', internalScore: 40, maxInternal: 50, attendancePct: 91, syllabusPct: 74, gradeEstimate: 'A+', onTrack: true },
    { courseId: 3, code: 'CS307', title: 'Computer Networks', credits: 3, facultyName: 'Dr. Meera Devi', internalScore: 38, maxInternal: 50, attendancePct: 88, syllabusPct: 68, gradeEstimate: 'A', onTrack: false },
    { courseId: 4, code: 'MA302', title: 'Linear Algebra & Discrete Math', credits: 3, facultyName: 'Prof. Kavitha M.', internalScore: 47, maxInternal: 50, attendancePct: 96, syllabusPct: 90, gradeEstimate: 'O', onTrack: true },
  ],
  nextExam: { id: 1, code: 'CS301', title: 'Data Structures & Algorithms', examDate: '2027-01-08', startTime: '09:30', hall: 'Hall B-204', seatNo: 'A-18' },
  prediction: { predictedGpa: 8.78, rangeLow: 8.58, rangeHigh: 8.96, confidencePct: 86, modelVersion: 'rf-v1.0-synthetic' },
  pendingStudyBlocks: 3,
  trend: [
    { label: 'Sem 1', gpa: 7.95, isEstimate: false },
    { label: 'Sem 2', gpa: 8.17, isEstimate: false },
    { label: 'Sem 3', gpa: 8.30, isEstimate: false },
    { label: 'Sem 4', gpa: 8.41, isEstimate: false },
    { label: 'Sem 5', gpa: 8.64, isEstimate: false },
    { label: 'Sem 6 (Est)', gpa: 8.78, isEstimate: true },
  ],
};

function formatDaysUntil(dateStr: string, isTa: boolean): string {
  const diff = Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (!Number.isFinite(diff)) return dateStr;
  if (diff <= 0) return isTa ? 'இன்று' : 'Today';
  if (diff === 1) return isTa ? '1 நாள்' : '1 Day';
  return isTa ? `${diff} நாட்கள்` : `${diff} Days`;
}

export function StudentDashboard() {
  const { language, navigate, setModal, mockQuizScore, searchQuery } = useApp();
  const { appUser } = useAuth();
  const t = UI_TEXT[language];
  const [whatIfHours, setWhatIfHours] = useState(14);

  const dashboardQuery = useQuery({
    queryKey: ['student-dashboard', appUser?.uid ?? 'anon'],
    enabled: Boolean(appUser),
    queryFn: async () => {
      const res = await authFetch('/api/v1/students/dashboard');
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error?.message || 'Unable to load dashboard data.');
      }
      return (await res.json()) as DashboardPayload;
    },
  });

  const data = appUser ? dashboardQuery.data ?? null : PREVIEW_PAYLOAD;

  if (appUser && dashboardQuery.isLoading) {
    return (
      <div className="rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-2xl text-center font-body text-body-md text-light-muted dark:text-dark-muted">
        {language === 'ta'
          ? 'உங்கள் கல்வி முகப்புத் தரவு ஏற்றப்படுகிறது...'
          : 'Loading your academic dashboard from PostgreSQL...'}
      </div>
    );
  }

  if (appUser && dashboardQuery.isError) {
    return (
      <div className="rounded-card border border-light-error/40 bg-light-error/10 text-light-error p-xl flex flex-wrap items-center justify-between gap-md">
        <span className="font-body text-body-md">
          {dashboardQuery.error instanceof Error
            ? dashboardQuery.error.message
            : language === 'ta'
              ? 'உங்கள் முகப்புத் தரவை தற்போது ஏற்ற முடியவில்லை.'
              : 'Unable to load your dashboard right now.'}
        </span>
        <button
          type="button"
          onClick={() => dashboardQuery.refetch()}
          className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-sm"
        >
          {language === 'ta' ? 'மீண்டும் முயற்சி செய்' : 'Retry'}
        </button>
      </div>
    );
  }

  const active = data ?? PREVIEW_PAYLOAD;
  const cgpaDelta = (active.student.cgpa - active.student.previousGpa).toFixed(2);
  const adjustedPredicted = Math.min(
    9.85,
    Math.max(active.student.cgpa - 0.1, active.prediction.predictedGpa + (whatIfHours - 14) * 0.024),
  );
  const chartData = active.trend.map((pt) => ({
    label: pt.label,
    actual: pt.isEstimate ? null : pt.gpa,
    estimate: pt.isEstimate ? Number(adjustedPredicted.toFixed(2)) : pt.label === 'Sem 5' ? pt.gpa : null,
  }));

  const filteredSubjects = active.subjects.filter(
    (s) =>
      !searchQuery.trim() ||
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.facultyName.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const pendingTaskCount = active.pendingStudyBlocks + (mockQuizScore !== null ? 0 : 1);

  return (
    <>
      {/* Welcome Banner — Wide Landscape Layout, Zero Clipping */}
      <section className="rounded-card bg-tile-lavender text-on-tile px-lg py-lg lg:px-2xl lg:py-xl flex flex-col gap-base w-full min-w-0">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-base w-full min-w-0">
          <div className="flex flex-col gap-xs min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-md">
              <h1 className="font-display text-headline-lg lg:text-display-lg text-on-tile break-words">
                {appUser
                  ? language === 'ta'
                    ? `காலை வணக்கம், ${active.student.fullName.split(' ')[0]}!`
                    : `Good morning, ${active.student.fullName.split(' ')[0]}!`
                  : t.studentWelcome}
              </h1>
              <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface/90 text-on-tile font-label text-label-sm shrink-0">
                <Icon name="local_fire_department" className="text-body-md text-light-warning shrink-0" filled />
                <span>
                  {language === 'ta'
                    ? `${active.student.streakDays}-நாள் தொடர்`
                    : `${active.student.streakDays}-Day Streak`}
                </span>
              </span>
            </div>
            <p className="font-body text-body-md text-on-tile/85 w-full leading-relaxed">
              {t.studentWelcomeSub}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-sm shrink-0">
            <button
              type="button"
              onClick={() => navigate('ai-tutor')}
              className="inline-flex items-center justify-center gap-xs px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              <Icon name="smart_toy" className="text-title-md shrink-0" />
              <span>{language === 'ta' ? 'AI ஆசிரியரிடம் கேளுங்கள்' : 'Ask Study Buddy'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 Pastel KPI Tiles */}
      <section aria-label={language === 'ta' ? 'மாணவர் அளவுகோல்கள்' : 'Student metrics'} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-xl">
        <article className="rounded-card bg-tile-lavender text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-sm">
              {language === 'ta' ? 'தற்போதைய CGPA' : 'Current CGPA'}
            </span>
            <Icon name="school" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {active.student.cgpa.toFixed(2)}
          </span>
          <span className="font-body text-body-sm">
            {language === 'ta'
              ? `கடந்த பருவத்தை விட ${Number(cgpaDelta) >= 0 ? `+${cgpaDelta}` : cgpaDelta}`
              : `${Number(cgpaDelta) >= 0 ? `+${cgpaDelta}` : cgpaDelta} vs last semester`}
          </span>
        </article>

        <article className="rounded-card bg-tile-mint text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-sm">
              {language === 'ta' ? 'வருகை விகிதம்' : 'Attendance Rate'}
            </span>
            <Icon name="event_available" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {active.student.attendancePct.toFixed(1)}%
          </span>
          <span className="font-body text-body-sm">
            {language === 'ta'
              ? `${active.student.departmentCode} பருவம் ${active.student.semester}`
              : `${active.student.departmentCode} Sem ${active.student.semester}`}
          </span>
        </article>

        <article className="rounded-card bg-tile-peach text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-sm">
              {language === 'ta' ? 'அடுத்த தேர்வு' : 'Next Exam'}
            </span>
            <Icon name="event_upcoming" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {active.nextExam
              ? formatDaysUntil(active.nextExam.examDate, language === 'ta')
              : language === 'ta'
                ? 'இல்லை'
                : 'None'}
          </span>
          <span className="font-body text-body-sm">
            {active.nextExam
              ? `${active.nextExam.code} • ${active.nextExam.hall}`
              : language === 'ta'
                ? 'தேர்வுகள் எதுவும் இல்லை'
                : 'No exams scheduled'}
          </span>
        </article>

        <article className="rounded-card bg-tile-sky text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-sm">
              {language === 'ta' ? 'கணிக்கப்பட்ட பருவ GPA' : 'Predicted Sem GPA'}
            </span>
            <Icon name="auto_awesome" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {adjustedPredicted.toFixed(2)}
          </span>
          <span className="font-body text-body-sm">
            {active.prediction.rangeLow.toFixed(2)}–{active.prediction.rangeHigh.toFixed(2)} •{' '}
            {language === 'ta' ? 'மதிப்பீடு மட்டுமே' : 'Estimate, not a guarantee'}
          </span>
        </article>
      </section>

      {/* Main 12-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <div className="lg:col-span-8 flex flex-col gap-xl">
          {/* Recharts CGPA Trend */}
          <article className="rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
            <header className="flex flex-wrap items-start justify-between gap-sm">
              <div className="flex flex-col gap-xs">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {language === 'ta' ? 'CGPA செயல்திறன் போக்கு' : 'CGPA Performance Trend'}
                </h2>
                <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                  {language === 'ta'
                    ? `பருவங்கள் 1–5 உண்மை மதிப்பெண்கள் & பருவம் 6 கணிப்பு (${active.prediction.confidencePct}% நம்பிக்கை)`
                    : `Semesters 1–5 actuals with Semester 6 forecast (${active.prediction.confidencePct}% confidence)`}
                </span>
              </div>
              <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm whitespace-nowrap">
                <Icon name="psychology" className="text-body-sm text-light-primary dark:text-dark-primary" />
                <span>{language === 'ta' ? 'மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல' : 'Estimate, not a guarantee'}</span>
              </span>
            </header>

            <div className="w-full h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 20, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="4 4" strokeOpacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis domain={[7.4, 9.8]} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(val: unknown) => [Number(val).toFixed(2), 'GPA']}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E5DDF9',
                      backgroundColor: '#FFFFFF',
                      color: '#27213D',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="actual"
                    stroke="#7C5CD6"
                    strokeWidth={3}
                    dot={{ r: 5, fill: '#7C5CD6' }}
                    activeDot={{ r: 7 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="estimate"
                    stroke="#2563EB"
                    strokeWidth={3}
                    strokeDasharray="6 5"
                    dot={{ r: 5, fill: '#2563EB' }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="pt-sm border-t border-light-border dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  {language === 'ta' ? 'படிப்பு நேர கணிப்பு சிமுலேட்டர்' : 'What-If Study Pace Simulator'}
                </span>
                <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                  {language === 'ta'
                    ? 'வாராந்திர திருப்புதல் நேரத்தை மாற்றி பருவம் 6 GPA-ஐக் கணிக்கவும்'
                    : 'Adjust weekly revision hours to preview estimated Sem 6 GPA'}
                </span>
              </div>
              <div className="flex items-center gap-md shrink-0">
                <input
                  type="range"
                  min={4}
                  max={24}
                  step={1}
                  value={whatIfHours}
                  onChange={(e) => setWhatIfHours(Number(e.target.value))}
                  aria-label={language === 'ta' ? 'வாராந்திர படிப்பு நேரம்' : 'Weekly study hours'}
                  className="w-36 accent-light-primary dark:accent-dark-primary"
                />
                <span className="font-label text-label-sm tabular-nums w-20 text-right">
                  {language === 'ta' ? `${whatIfHours} மணி/வாரம்` : `${whatIfHours} hrs/wk`}
                </span>
              </div>
            </div>
          </article>

          {/* Subject Marks & Attendance */}
          <article className="rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
            <header className="flex items-center justify-between gap-sm">
              <div className="flex flex-col gap-xs">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {language === 'ta' ? 'பாட மதிப்பெண்கள் & வருகை' : 'Subject Marks & Attendance'}
                </h2>
                <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                  {appUser
                    ? language === 'ta'
                      ? `நேரடி தரவுத்தள பதிவுகள் • ${active.student.rollNo}`
                      : `Live PostgreSQL records • ${active.student.rollNo}`
                    : language === 'ta'
                      ? 'டெமோ கணக்கு பதிவுகள் • அனைத்து தளங்களும் செயல்படுகின்றன'
                      : 'Demo workspace • All portals active'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('academic')}
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
              >
                {language === 'ta' ? 'அனைத்தையும் பார்க்க' : 'View All'}
              </button>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-border dark:border-dark-border text-light-muted dark:text-dark-muted font-label text-label-sm">
                    <th className="py-sm pr-md">{language === 'ta' ? 'பாடம்' : 'Subject'}</th>
                    <th className="py-sm pr-md">{language === 'ta' ? 'உள் மதிப்பெண்' : 'Internal Marks'}</th>
                    <th className="hidden sm:table-cell py-sm pr-md">{language === 'ta' ? 'வருகை' : 'Attendance'}</th>
                    <th className="py-sm text-right">{language === 'ta' ? 'நிலை' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border font-body text-body-md">
                  {filteredSubjects.map((subj) => (
                    <tr
                      key={subj.code}
                      className="hover:bg-light-surface-subtle/50 dark:hover:bg-dark-surface-subtle/40 transition-colors"
                    >
                      <td className="py-md pr-md">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg">{subj.title}</span>
                          <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                            {subj.code} • {subj.facultyName}
                          </span>
                        </div>
                      </td>
                      <td className="py-md pr-md tabular-nums whitespace-nowrap">
                        {subj.internalScore} / {subj.maxInternal}
                      </td>
                      <td className="hidden sm:table-cell py-md pr-md tabular-nums">
                        {subj.attendancePct}%
                      </td>
                      <td className="py-md text-right">
                        <span
                          className={`inline-flex items-center gap-xs whitespace-nowrap px-sm py-xs rounded-full font-label text-label-sm ${
                            subj.onTrack
                              ? 'bg-light-success text-light-on-success dark:bg-dark-success dark:text-dark-on-success'
                              : 'bg-light-warning text-light-on-warning dark:bg-dark-warning dark:text-dark-on-warning'
                          }`}
                        >
                          <Icon
                            name={subj.onTrack ? 'check_circle' : 'lightbulb'}
                            className="text-body-sm"
                          />
                          <span>
                            {subj.onTrack
                              ? language === 'ta'
                                ? 'சரியான பாதை'
                                : 'On Track'
                              : language === 'ta'
                                ? 'கவனப் பகுதி'
                                : 'Focus Area'}
                          </span>
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredSubjects.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-lg text-center text-light-muted dark:text-dark-muted font-body text-body-sm"
                      >
                        {language === 'ta'
                          ? `"${searchQuery}" என்ற தேடலுக்குப் பொருந்தும் பாடங்கள் இல்லை.`
                          : `No subjects match "${searchQuery}".`}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>
        </div>

        {/* Right 4 Columns */}
        <div className="lg:col-span-4 flex flex-col gap-xl">
          <article className="rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
            <header className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {language === 'ta' ? 'நிலுவை பணிகள்' : 'Pending Tasks'}
              </h2>
              <span className="font-label text-label-sm text-light-primary dark:text-dark-primary tabular-nums">
                {pendingTaskCount}
              </span>
            </header>

            <div className="flex flex-col gap-md">
              <div className="rounded-lg bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-base flex flex-col gap-sm">
                <div className="flex items-start justify-between gap-sm">
                  <span className="font-label text-label-lg">
                    {language === 'ta' ? 'கிராப் டிராவர்சல் மாதிரி வினாடி வினா' : 'Graph Traversal Mock Quiz'}
                  </span>
                  <span className="font-label text-label-sm text-light-warning dark:text-dark-warning whitespace-nowrap">
                    {mockQuizScore !== null
                      ? language === 'ta'
                        ? `${mockQuizScore}% முடிந்தது`
                        : `${mockQuizScore}% Done`
                      : language === 'ta'
                        ? 'இன்று கடைசி'
                        : 'Due Today'}
                  </span>
                </div>
                <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                  {language === 'ta'
                    ? 'CS301 • விரைவு பயிற்சி, 3 முக்கிய கேள்விகள்'
                    : 'CS301 • Quick warm-up, 3 core questions'}
                </span>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'mock-test' })}
                  className="w-full py-sm rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 transition-opacity"
                >
                  {mockQuizScore !== null
                    ? language === 'ta'
                      ? 'மீண்டும் மாதிரி தேர்வு எழுது'
                      : 'Retake Mock Test'
                    : language === 'ta'
                      ? 'மாதிரி தேர்வு தொடங்கு'
                      : 'Start Mock Test'}
                </button>
              </div>

              <div className="rounded-lg bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-base flex flex-col gap-sm">
                <div className="flex items-start justify-between gap-sm">
                  <span className="font-label text-label-lg">
                    {language === 'ta' ? 'படிப்பு திட்ட நேரங்கள்' : 'Study Planner Blocks'}
                  </span>
                  <span className="font-body text-body-sm text-light-muted dark:text-dark-muted whitespace-nowrap">
                    {language === 'ta'
                      ? `${active.pendingStudyBlocks} மீதம்`
                      : `${active.pendingStudyBlocks} open`}
                  </span>
                </div>
                <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                  {language === 'ta'
                    ? 'தேர்வுகளுக்கு முன் உங்கள் மீள்பார்வை வேகத்தை நிலையாக வைத்திருங்கள்'
                    : 'Keep your revision pace steady ahead of exams'}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('planner')}
                  className="w-full py-sm rounded-full bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-primary-accent/30 dark:hover:bg-dark-primary-accent/30 transition-colors"
                >
                  {language === 'ta' ? 'படிப்பு திட்டத்தைத் திற' : 'Open Study Planner'}
                </button>
              </div>
            </div>
          </article>

          <article className="rounded-card bg-tile-mint text-on-tile p-xl flex flex-col gap-md">
            <h2 className="font-headline text-headline-md">
              {language === 'ta' ? 'அடுத்த முக்கிய படிகள்' : 'Top Next Steps'}
            </h2>
            <div className="flex flex-col gap-sm">
              <div className="flex items-start gap-sm">
                <Icon name="auto_awesome" className="text-title-md shrink-0 mt-0.5" />
                <div className="flex flex-col gap-xs">
                  <span className="font-label text-label-lg">
                    {language === 'ta'
                      ? 'வழிகாட்டிய கவனம் • கணினி வலைப்பின்னல்'
                      : 'Guided Focus • Computer Networks'}
                  </span>
                  <p className="font-body text-body-sm text-on-tile/85">
                    {language === 'ta'
                      ? 'இறுதித் தேர்வுகளுக்கு முன் நம்பிக்கையுடன் தயாராக, Study Buddy உடன் CIDR சப்நெட்டிங் பயிற்சிகளை மீள்பார்வை செய்யவும்.'
                      : 'Review CIDR subnetting drills with Study Buddy to build calm confidence before finals.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('ai-tutor')}
                className="self-start px-md py-xs rounded-full bg-light-surface text-on-tile font-label text-label-sm hover:bg-light-surface-subtle transition-colors"
              >
                {language === 'ta' ? 'Study Buddy திற' : 'Open Study Buddy'}
              </button>
            </div>
            <div className="pt-sm border-t border-on-tile/10 flex flex-col gap-xs">
              <span className="font-label text-label-lg tabular-nums">
                {language === 'ta' ? 'வேலைவாய்ப்பு தயார்நிலை: 84%' : 'Placement Readiness: 84%'}
              </span>
              <p className="font-body text-body-sm text-on-tile/85">
                {language === 'ta'
                  ? 'வளாக வேலைவாய்ப்பு இயக்கங்களுக்கு முன் உங்கள் சுயவிவரப் பதிப்புகளைப் புதுப்பித்து வைக்கவும்.'
                  : 'Keep your resume versions updated before upcoming campus drives.'}
              </p>
              <button
                type="button"
                onClick={() => navigate('resume')}
                className="self-start mt-xs font-label text-label-sm underline"
              >
                {language === 'ta' ? 'Career DNA புதுப்பி →' : 'Update Career DNA →'}
              </button>
            </div>
          </article>
        </div>
      </div>
    </>
  );
}
