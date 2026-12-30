import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { EmptyPdfButton } from '../components/EmptyPdfButton';
import { EXAM_SCHEDULE } from '../data/initialData';
import { UI_TEXT } from '../data/translations';

interface ExamsPayload {
  hallTicket: string;
  totalPapers: number;
  coreCount: number;
  electiveCount: number;
  exams: Array<{
    id: number;
    courseId: number;
    code: string;
    title: string;
    examDate: string;
    startTime: string;
    endTime: string;
    hall: string;
    seatNo: string;
    examType: string;
    syllabusNote: string;
  }>;
  reminders: Array<{
    id: number;
    examId: number | null;
    text: string;
    isDone: boolean;
    dueAt: string | null;
  }>;
}

export function ExamSchedule() {
  const { language, rememberNotes, setRememberNotes, showToast } = useApp();
  const { appUser } = useAuth();
  const queryClient = useQueryClient();
  const t = UI_TEXT[language];
  const isTa = language === 'ta';
  const [filter, setFilter] = useState<'all' | 'core' | 'elective'>('all');
  const [newNote, setNewNote] = useState('');

  const examsQuery = useQuery({
    queryKey: ['exams', filter, appUser?.uid ?? 'anon'],
    enabled: Boolean(appUser),
    queryFn: async () => {
      const res = await authFetch(`/api/v1/exams?type=${filter}`);
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error?.message || 'Unable to load exams.');
      }
      return (await res.json()) as ExamsPayload;
    },
  });

  const addReminderMutation = useMutation({
    mutationFn: async (text: string) => {
      const res = await authFetch('/api/v1/exams/reminders', {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error('Unable to save reminder.');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      showToast(isTa ? 'நினைவூட்டல் PostgreSQL இல் சேமிக்கப்பட்டது.' : 'Reminder saved to PostgreSQL.');
    },
    onError: () =>
      showToast(isTa ? 'தற்போது நினைவூட்டலைச் சேமிக்க முடியவில்லை.' : 'Could not save reminder right now.'),
  });

  const toggleReminderMutation = useMutation({
    mutationFn: async ({ id, isDone }: { id: number; isDone: boolean }) => {
      const res = await authFetch(`/api/v1/exams/reminders/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isDone }),
      });
      if (!res.ok) throw new Error('Unable to update reminder.');
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exams'] }),
  });

  const deleteReminderMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await authFetch(`/api/v1/exams/reminders/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Unable to delete reminder.');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      showToast(isTa ? 'நினைவூட்டல் நீக்கப்பட்டது.' : 'Reminder removed.');
    },
  });

  const liveData = appUser ? examsQuery.data ?? null : null;
  const examRows = appUser
    ? liveData?.exams ?? []
    : EXAM_SCHEDULE.filter((e) => filter === 'all' || e.type === filter).map((e, i) => ({
        id: i + 1,
        courseId: i + 1,
        code: e.code,
        title: e.name,
        examDate: e.date,
        startTime: e.time,
        endTime: '',
        hall: e.hall,
        seatNo: e.seat,
        examType: e.type,
        syllabusNote: e.meta,
      }));

  const remindersList = appUser
    ? (liveData?.reminders ?? []).map((r) => ({
        id: String(r.id),
        numericId: r.id,
        text: r.text,
        meta: r.dueAt
          ? isTa
            ? `காலக்கெடு ${r.dueAt}`
            : `Due ${r.dueAt}`
          : isTa
            ? 'சேமிக்கப்பட்ட நினைவூட்டல்'
            : 'Saved reminder',
        checked: r.isDone,
      }))
    : rememberNotes.map((n) => ({
        id: n.id,
        numericId: null as number | null,
        text: n.text,
        meta: n.meta,
        checked: Boolean(n.checked),
      }));

  const addRemember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newNote.trim();
    if (!trimmed) return;
    if (appUser) {
      addReminderMutation.mutate(trimmed);
    } else {
      setRememberNotes((prev) => [
        {
          id: `r-${Date.now()}`,
          text: trimmed,
          meta: isTa ? 'முன்னோட்டம் • இன்று சேர்க்கப்பட்டது' : 'Preview • Added today',
          pinned: false,
          checked: false,
        },
        ...prev,
      ]);
      showToast(isTa ? 'நினைவூட்டல் குறிப்பு உள்ளூரில் சேமிக்கப்பட்டது.' : 'Remember note saved locally.');
    }
    setNewNote('');
  };

  const toggleCheck = (item: { id: string; numericId: number | null; checked: boolean }) => {
    if (appUser && item.numericId !== null) {
      toggleReminderMutation.mutate({ id: item.numericId, isDone: !item.checked });
    } else {
      setRememberNotes((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, checked: !n.checked } : n)),
      );
    }
  };

  const removeNote = (item: { id: string; numericId: number | null }) => {
    if (appUser && item.numericId !== null) {
      deleteReminderMutation.mutate(item.numericId);
    } else {
      setRememberNotes((prev) => prev.filter((n) => n.id !== item.id));
    }
  };

  return (
    <>
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-base">
        <div className="flex flex-col gap-xs">
          <h1 className="font-display text-display-lg text-light-on-background dark:text-dark-on-background">
            {t.examsTitle}
          </h1>
          <p className="font-body text-body-md text-light-muted dark:text-dark-muted">
            {t.examsSub}
          </p>
        </div>

        <div className="flex items-center gap-xs p-1 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border self-start">
          {[
            { id: 'all' as const, label: isTa ? 'அனைத்து தேர்வுகளும்' : 'All Exams' },
            { id: 'core' as const, label: isTa ? 'முதன்மை' : 'Core' },
            { id: 'elective' as const, label: isTa ? 'விருப்பப் பாடம்' : 'Elective' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-md py-xs rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-subtle dark:text-dark-on-surface-subtle'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-xl">
        <article className="rounded-card bg-tile-peach text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'அடுத்த தேர்வு' : 'Next Exam'}</span>
            <Icon name="event_upcoming" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {examRows[0]?.examDate ?? '—'}
          </span>
          <span className="font-body text-body-sm">
            {examRows[0]
              ? `${examRows[0].code} • ${examRows[0].startTime}`
              : isTa
                ? 'தேர்வுகள் இல்லை'
                : 'No exams'}
          </span>
        </article>
        <article className="rounded-card bg-tile-lavender text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'மொத்த தாள்கள்' : 'Total Papers'}</span>
            <Icon name="assignment" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {liveData?.totalPapers ?? 5}
          </span>
          <span className="font-body text-body-sm">
            {isTa
              ? `${liveData?.coreCount ?? 4} முதன்மை • ${liveData?.electiveCount ?? 1} விருப்பப் பாடம்`
              : `${liveData?.coreCount ?? 4} Core • ${liveData?.electiveCount ?? 1} Elective`}
          </span>
        </article>
        <article className="rounded-card bg-tile-sky text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'நினைவூட்டல் குறிப்புகள்' : 'Remember Notes'}</span>
            <Icon name="sticky_note_2" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">{remindersList.length}</span>
          <span className="font-body text-body-sm">
            {isTa
              ? `${remindersList.filter((r) => !r.checked).length} நிலுவை உருப்படிகள்`
              : `${remindersList.filter((r) => !r.checked).length} pending items`}
          </span>
        </article>
        <article className="rounded-card bg-tile-mint text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'தயார்நிலை' : 'Prep Readiness'}</span>
            <Icon name="verified" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">78%</span>
          <span className="font-body text-body-sm">
            {isTa ? 'மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல' : 'Estimate, not a guarantee'}
          </span>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <article className="lg:col-span-7 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
          <header className="flex flex-wrap items-center justify-between gap-sm">
            <h2 className="font-headline text-headline-md">
              {isTa ? 'பருவ இறுதி தேர்வு அட்டவணை' : 'End-Semester Timetable'}
            </h2>
            <span className="font-body text-body-sm text-light-muted dark:text-dark-muted tabular-nums">
              {isTa ? 'ஹால் டிக்கெட்' : 'Hall Ticket'} #{liveData?.hallTicket ?? 'HT-21CSE048'}
            </span>
          </header>

          {appUser && examsQuery.isLoading ? (
            <div className="py-xl text-center text-light-muted dark:text-dark-muted font-body text-body-sm">
              {isTa ? 'தேர்வு அட்டவணை ஏற்றப்படுகிறது...' : 'Loading exam timetable...'}
            </div>
          ) : appUser && examsQuery.isError ? (
            <div className="rounded-input border border-light-error/40 bg-light-error/10 text-light-error px-md py-md flex items-center justify-between">
              <span className="font-body text-body-sm">
                {isTa ? 'தேர்வு அட்டவணையை ஏற்ற முடியவில்லை.' : 'Could not load exam schedule.'}
              </span>
              <button type="button" onClick={() => examsQuery.refetch()} className="font-label text-label-sm underline">
                {isTa ? 'மீண்டும் முயற்சி செய்' : 'Retry'}
              </button>
            </div>
          ) : examRows.length === 0 ? (
            <div className="py-xl text-center flex flex-col items-center gap-3 text-light-muted dark:text-dark-muted font-body text-body-sm">
              <span>{isTa ? 'இந்த வடிப்பானுக்கு தேர்வுகள் இல்லை.' : 'No exams found for this filter.'}</span>
              <EmptyPdfButton
                title="Exam Timetable Sheet"
                subtitle="Blank printable exam schedule & seating PDF"
                filename="EduPartner_Exam_Schedule_Template"
                fields={['Student Name', 'Semester', 'Department', 'Exam Hall']}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-border dark:border-dark-border text-light-muted dark:text-dark-muted font-label text-label-sm">
                    <th className="py-sm pr-md">{isTa ? 'பாடம்' : 'Subject'}</th>
                    <th className="py-sm pr-md">{isTa ? 'தேதி & நேரம்' : 'Date & Time'}</th>
                    <th className="hidden sm:table-cell py-sm pr-md">{isTa ? 'அறை & இருக்கை' : 'Hall & Seat'}</th>
                    <th className="py-sm text-right">{isTa ? 'வகை' : 'Type'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border font-body text-body-md">
                  {examRows.map((exam) => (
                    <tr key={exam.id}>
                      <td className="py-md pr-md">
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg">
                            {exam.code} • {exam.title}
                          </span>
                          <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                            {exam.syllabusNote}
                          </span>
                        </div>
                      </td>
                      <td className="py-md pr-md tabular-nums whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-medium">{exam.examDate}</span>
                          <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                            {exam.endTime ? `${exam.startTime} – ${exam.endTime}` : exam.startTime}
                          </span>
                        </div>
                      </td>
                      <td className="hidden sm:table-cell py-md pr-md whitespace-nowrap">
                        <div className="flex flex-col">
                          <span>{exam.hall}</span>
                          <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                            {isTa ? `இருக்கை ${exam.seatNo}` : `Seat ${exam.seatNo}`}
                          </span>
                        </div>
                      </td>
                      <td className="py-md text-right">
                        <span className="inline-flex items-center gap-xs whitespace-nowrap px-sm py-xs rounded-full bg-light-surface-subtle text-light-on-surface-subtle dark:bg-dark-surface-subtle dark:text-dark-on-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm capitalize">
                          <Icon name={exam.examType === 'core' ? 'menu_book' : 'auto_awesome'} className="text-body-sm" />
                          <span>
                            {isTa
                              ? exam.examType === 'core'
                                ? 'முதன்மை'
                                : 'விருப்பம்'
                              : exam.examType}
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
            <header className="flex items-center justify-between gap-sm">
              <div className="flex items-center gap-xs">
                <Icon name="bookmark_added" className="text-title-md text-light-primary dark:text-dark-primary" />
                <h2 className="font-headline text-headline-md">
                  {isTa ? 'நினைவூட்டல் செய்திகள்' : 'Remember Messages'}
                </h2>
              </div>
              <span className="font-body text-body-sm text-light-muted dark:text-dark-muted tabular-nums">
                {isTa ? `${remindersList.length} செயல்பாட்டில்` : `${remindersList.length} Active`}
              </span>
            </header>

            <form onSubmit={addRemember} className="flex gap-sm">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder={isTa ? 'தேர்வு நினைவூட்டலைச் சேர்...' : 'Add exam reminder...'}
                className="flex-1 rounded-input border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background px-md py-sm font-body text-body-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/30 focus:outline-none"
              />
              <button
                type="submit"
                disabled={addReminderMutation.isPending}
                className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap hover:opacity-90 disabled:opacity-60"
              >
                {isTa ? 'சேமி' : 'Save'}
              </button>
            </form>

            {remindersList.length === 0 ? (
              <div className="py-lg text-center flex flex-col items-center gap-3 font-body text-body-sm text-light-muted dark:text-dark-muted">
                <span>
                  {isTa
                    ? 'இன்னும் நினைவூட்டல்கள் இல்லை. தயாராக இருக்க மேலே சேர்க்கவும்.'
                    : 'No reminders yet. Add one above to stay prepared.'}
                </span>
                <EmptyPdfButton
                  title="Exam Reminders Sheet"
                  subtitle="Blank printable exam checklist PDF"
                  filename="EduPartner_Exam_Reminders_Template"
                  fields={['Student Name', 'Course', 'Exam Date', 'Checklist']}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-sm">
                {remindersList.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-lg bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-md flex items-start justify-between gap-sm"
                  >
                    <label className="flex items-start gap-sm cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={note.checked}
                        onChange={() => toggleCheck(note)}
                        className="mt-1 rounded border-light-border accent-light-primary dark:accent-dark-primary"
                      />
                      <div className="flex flex-col min-w-0">
                        <span
                          className={`font-body text-body-sm ${
                            note.checked ? 'line-through text-light-muted dark:text-dark-muted' : ''
                          }`}
                        >
                          {note.text}
                        </span>
                        <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                          {note.meta}
                        </span>
                      </div>
                    </label>
                    <button
                      type="button"
                      aria-label={isTa ? 'நினைவூட்டலை நீக்கு' : 'Remove reminder'}
                      onClick={() => removeNote(note)}
                      className="text-light-muted dark:text-dark-muted hover:text-light-danger shrink-0"
                    >
                      <Icon name="close" className="text-body-md" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="rounded-card bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-lg flex items-start gap-md">
            <Icon name="auto_awesome" className="text-headline-md text-light-primary dark:text-dark-primary shrink-0" />
            <div className="flex flex-col gap-xs">
              <span className="font-title text-title-md">
                {isTa ? 'AI தயாரிப்பு குறிப்பு' : 'AI Prep Reminder'}
              </span>
              <p className="font-body text-body-sm text-pretty">
                {isTa ? (
                  <>
                    மாதிரி தாள்களுக்குச் செல்வதற்கு முன் ஒவ்வொரு அலகையும் அமைதியாகக் கவனம் செலுத்திப் படிக்கவும்.{' '}
                    <em>மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல.</em>
                  </>
                ) : (
                  <>
                    Focus calmly on one unit at a time before switching to mock papers.{' '}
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
