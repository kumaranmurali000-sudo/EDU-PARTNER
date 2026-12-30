import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { EmptyPdfButton } from '../components/EmptyPdfButton';
import { UI_TEXT } from '../data/translations';

interface PlannerPayload {
  items: Array<{
    id: number;
    dayKey: 'thu' | 'fri' | 'sat';
    startLabel: string;
    title: string;
    durationMins: number;
    priority: string;
    isDone: boolean;
    courseCode: string | null;
  }>;
  doneCount: number;
  totalCount: number;
  plannedHours: number;
  completedHours: number;
  streakDays: number;
}

export function StudyPlanner() {
  const { language, studyBlocks, setStudyBlocks, showToast } = useApp();
  const { appUser } = useAuth();
  const queryClient = useQueryClient();
  const t = UI_TEXT[language];
  const isTa = language === 'ta';
  const [activeDay, setActiveDay] = useState<'thu' | 'fri' | 'sat'>('thu');
  const [newTask, setNewTask] = useState('');
  const [newTime, setNewTime] = useState('06:00 PM – 07:00 PM');

  const plannerQuery = useQuery({
    queryKey: ['planner-blocks', appUser?.uid ?? 'anon'],
    enabled: Boolean(appUser),
    queryFn: async () => {
      const res = await authFetch('/api/v1/planner/blocks');
      if (!res.ok) throw new Error('Unable to load study planner.');
      return (await res.json()) as PlannerPayload;
    },
  });

  const addMutation = useMutation({
    mutationFn: async ({ title, startLabel, dayKey }: { title: string; startLabel: string; dayKey: 'thu' | 'fri' | 'sat' }) => {
      const res = await authFetch('/api/v1/planner/blocks', {
        method: 'POST',
        body: JSON.stringify({ title, startLabel, dayKey, durationMins: 60 }),
      });
      if (!res.ok) throw new Error('Unable to add study block.');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['planner-blocks'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      showToast(isTa ? 'படிப்பு நேரம் PostgreSQL இல் சேமிக்கப்பட்டது.' : 'Study block saved to PostgreSQL.');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isDone }: { id: number; isDone: boolean }) => {
      const res = await authFetch(`/api/v1/planner/blocks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isDone }),
      });
      if (!res.ok) throw new Error('Unable to update study block.');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['planner-blocks'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await authFetch(`/api/v1/planner/blocks/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Unable to delete study block.');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['planner-blocks'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      showToast(isTa ? 'படிப்பு நேரம் நீக்கப்பட்டது.' : 'Study block removed.');
    },
  });

  const blocks = appUser
    ? (plannerQuery.data?.items ?? []).map((b) => ({
        id: String(b.id),
        numericId: b.id,
        day: b.dayKey,
        title: b.title,
        timeSlot: b.startLabel,
        subtitle: `${b.courseCode ?? (isTa ? 'தனிப்பயன்' : 'Custom')} • ${b.durationMins} ${isTa ? 'நிமிடம்' : 'mins'}`,
        done: b.isDone,
      }))
    : studyBlocks.map((b) => ({
        id: b.id,
        numericId: null as number | null,
        day: b.day,
        title: b.title,
        timeSlot: b.timeSlot,
        subtitle: b.subtitle,
        done: b.done,
      }));

  const dayBlocks = blocks.filter((b) => b.day === activeDay);
  const doneCount = appUser ? plannerQuery.data?.doneCount ?? 0 : blocks.filter((b) => b.done).length;
  const totalCount = appUser ? plannerQuery.data?.totalCount ?? 0 : blocks.length;
  const plannedHours = appUser ? plannerQuery.data?.plannedHours ?? 0 : Number((totalCount * 1.0).toFixed(1));
  const completedHours = appUser ? plannerQuery.data?.completedHours ?? 0 : Number((doneCount * 1.0).toFixed(1));
  const streakDays = appUser ? plannerQuery.data?.streakDays ?? 5 : 5;

  const toggleDone = (block: { id: string; numericId: number | null; done: boolean }) => {
    if (appUser && block.numericId !== null) {
      toggleMutation.mutate({ id: block.numericId, isDone: !block.done });
    } else {
      setStudyBlocks((prev) =>
        prev.map((b) => (b.id === block.id ? { ...b, done: !b.done } : b)),
      );
    }
  };

  const removeBlock = (block: { id: string; numericId: number | null }) => {
    if (appUser && block.numericId !== null) {
      deleteMutation.mutate(block.numericId);
    } else {
      setStudyBlocks((prev) => prev.filter((b) => b.id !== block.id));
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    if (appUser) {
      addMutation.mutate({
        title: newTask.trim(),
        startLabel: newTime.trim() || '06:00 PM',
        dayKey: activeDay,
      });
    } else {
      setStudyBlocks((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          day: activeDay,
          course: 'Custom',
          title: newTask.trim(),
          timeSlot: newTime.trim() || '06:00 PM – 07:00 PM',
          subtitle: isTa ? 'திட்டமிட்ட நேரம்' : 'Planned Block',
          icon: 'schedule',
          done: false,
        },
      ]);
      showToast(isTa ? 'படிப்பு நேரம் உள்ளூரில் சேர்க்கப்பட்டது.' : 'Added study block locally.');
    }
    setNewTask('');
  };

  const dayShort = (d: 'thu' | 'fri' | 'sat') =>
    d === 'thu' ? (isTa ? 'வியா' : 'Thu') : d === 'fri' ? (isTa ? 'வெள்' : 'Fri') : isTa ? 'சனி' : 'Sat';

  return (
    <>
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-base">
        <div className="flex flex-col gap-xs">
          <h1 className="font-display text-display-lg text-light-on-background dark:text-dark-on-background">
            {t.plannerTitle}
          </h1>
          <p className="font-body text-body-md text-light-muted dark:text-dark-muted">
            {t.plannerSub}
          </p>
        </div>
        <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm whitespace-nowrap self-start sm:self-auto">
          <Icon name="auto_awesome" className="text-body-sm text-light-primary dark:text-dark-primary" />
          <span>
            {appUser
              ? isTa
                ? 'PostgreSQL படிப்புத் திட்டம்'
                : 'PostgreSQL Study Plan'
              : isTa
                ? 'முன்னோட்டத் திட்டம்'
                : 'Preview Plan'}
          </span>
        </span>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-xl">
        <article className="rounded-card bg-tile-lavender text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'வாராந்திர இலக்கு' : 'Weekly Goal'}</span>
            <Icon name="schedule" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {plannedHours} {isTa ? 'மணி' : 'hrs'}
          </span>
          <span className="font-body text-body-sm">
            {completedHours} {isTa ? 'மணி முடிந்தது' : 'hrs completed'}
          </span>
        </article>
        <article className="rounded-card bg-tile-mint text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'முடிந்த நேரங்கள்' : 'Blocks Completed'}</span>
            <Icon name="task_alt" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {doneCount} / {totalCount}
          </span>
          <span className="font-body text-body-sm">
            {Math.round((doneCount / Math.max(1, totalCount)) * 100)}% {isTa ? 'முடிந்தது' : 'complete'}
          </span>
        </article>
        <article className="rounded-card bg-tile-peach text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'இன்றைய சுமை' : "Today's Load"}</span>
            <Icon name="event" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">{dayBlocks.length}</span>
          <span className="font-body text-body-sm">
            {isTa ? 'திட்டமிட்ட படிப்பு நேரங்கள்' : 'Scheduled study blocks'}
          </span>
        </article>
        <article className="rounded-card bg-tile-sky text-on-tile p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm">{isTa ? 'கவனத் தொடர்' : 'Focus Streak'}</span>
            <Icon name="bolt" className="text-title-md" />
          </div>
          <span className="font-display text-display-lg tabular-nums">
            {streakDays} {isTa ? 'நாட்கள்' : 'Days'}
          </span>
          <span className="font-body text-body-sm">
            {isTa ? 'நிலையான தினசரி வேகம்' : 'Consistent daily pacing'}
          </span>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        <article className="lg:col-span-8 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base">
          <header className="flex flex-wrap items-center justify-between gap-sm">
            <h2 className="font-headline text-headline-md">
              {activeDay === 'thu'
                ? isTa
                  ? 'வியாழன் படிப்பு நேரங்கள்'
                  : 'Thursday Study Blocks'
                : activeDay === 'fri'
                  ? isTa
                    ? 'வெள்ளி படிப்பு நேரங்கள்'
                    : 'Friday Study Blocks'
                  : isTa
                    ? 'சனி படிப்பு நேரங்கள்'
                    : 'Saturday Study Blocks'}
            </h2>
            <div className="flex items-center gap-xs p-1 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border">
              {(['thu', 'fri', 'sat'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setActiveDay(d)}
                  className={`px-md py-xs rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                    activeDay === d
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-subtle dark:text-dark-on-surface-subtle'
                  }`}
                >
                  {dayShort(d)}
                </button>
              ))}
            </div>
          </header>

          {appUser && plannerQuery.isLoading ? (
            <div className="py-xl text-center text-light-muted dark:text-dark-muted font-body text-body-sm">
              {isTa ? 'உங்கள் படிப்பு நேரங்கள் ஏற்றப்படுகின்றன...' : 'Loading your study blocks...'}
            </div>
          ) : appUser && plannerQuery.isError ? (
            <div className="rounded-input border border-light-error/40 bg-light-error/10 text-light-error px-md py-md flex items-center justify-between">
              <span className="font-body text-body-sm">
                {isTa ? 'படிப்பு திட்டத்தை ஏற்ற முடியவில்லை.' : 'Could not load study planner.'}
              </span>
              <button type="button" onClick={() => plannerQuery.refetch()} className="font-label text-label-sm underline">
                {isTa ? 'மீண்டும் முயற்சி செய்' : 'Retry'}
              </button>
            </div>
          ) : dayBlocks.length === 0 ? (
            <div className="py-xl text-center flex flex-col items-center gap-3 text-light-muted dark:text-dark-muted font-body text-body-sm">
              <span>
                {isTa
                  ? 'இந்த நாளுக்கு இன்னும் படிப்பு நேரங்கள் திட்டமிடப்படவில்லை. வலதுபுறம் ஒன்றைச் சேர்க்கவும்!'
                  : 'No blocks scheduled for this day yet. Add one on the right!'}
              </span>
              <EmptyPdfButton
                title="Daily Study Planner Sheet"
                subtitle="Blank printable revision schedule PDF"
                filename="EduPartner_Study_Planner_Template"
                fields={['Student Name', 'Day', 'Goal Hours', 'Date']}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-md">
              {dayBlocks.map((block) => (
                <div
                  key={block.id}
                  className="rounded-lg bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-base flex flex-col sm:flex-row sm:items-center justify-between gap-md"
                >
                  <div className="flex items-start gap-md">
                    <Icon
                      name={block.done ? 'check_circle' : 'schedule'}
                      className={`text-headline-md shrink-0 mt-0.5 ${
                        block.done
                          ? 'text-light-success dark:text-dark-success'
                          : 'text-light-primary dark:text-dark-primary'
                      }`}
                    />
                    <div className="flex flex-col">
                      <span
                        className={`font-label text-label-lg ${
                          block.done ? 'line-through text-light-muted dark:text-dark-muted' : ''
                        }`}
                      >
                        {block.title}
                      </span>
                      <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                        {block.timeSlot} • {block.subtitle}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-xs shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleDone(block)}
                      className={`px-md py-xs rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                        block.done
                          ? 'bg-light-success text-light-on-success dark:bg-dark-success dark:text-dark-on-success'
                          : 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary hover:opacity-90'
                      }`}
                    >
                      {block.done ? (isTa ? 'முடிந்தது' : 'Done') : isTa ? 'முடித்ததாக குறி' : 'Mark Done'}
                    </button>
                    <button
                      type="button"
                      aria-label={isTa ? 'படிப்பு நேரத்தை நீக்கு' : 'Remove study block'}
                      onClick={() => removeBlock(block)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-light-muted hover:text-light-danger"
                    >
                      <Icon name="close" className="text-body-md" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <div className="lg:col-span-4 flex flex-col gap-xl">
          <form
            onSubmit={handleAdd}
            className="rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl shadow-sm flex flex-col gap-base"
          >
            <h2 className="font-headline text-headline-md">
              {isTa ? 'படிப்பு நேரத்தைச் சேர்' : 'Add Study Block'}
            </h2>
            <div className="flex flex-col gap-xs">
              <label htmlFor="block-task" className="font-label text-label-sm">
                {isTa ? 'தலைப்பு அல்லது பணி' : 'Topic or Task'}
              </label>
              <input
                id="block-task"
                type="text"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                placeholder={isTa ? 'எ.கா. CS307 சப்நெட்டிங் மீள்பார்வை' : 'e.g. CS307 Subnetting Recap'}
                className="rounded-input border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background px-md py-sm font-body text-body-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/30 focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="block-time" className="font-label text-label-sm">
                {isTa ? 'நேர இடைவெளி' : 'Time Slot'}
              </label>
              <input
                id="block-time"
                type="text"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="rounded-input border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background px-md py-sm font-body text-body-sm focus:border-light-primary focus:ring-2 focus:ring-light-primary/30 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={addMutation.isPending}
              className="w-full inline-flex items-center justify-center gap-xs py-sm rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              <Icon name="add" className="text-title-md" />
              <span>
                {isTa ? `${dayShort(activeDay)} இல் சேர்` : `Add to ${dayShort(activeDay)}`}
              </span>
            </button>
          </form>

          <article className="rounded-card bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-lg flex items-start gap-md">
            <Icon name="auto_awesome" className="text-headline-md text-light-primary dark:text-dark-primary shrink-0" />
            <div className="flex flex-col gap-xs">
              <span className="font-title text-title-md">
                {isTa ? 'AI வேகக் குறிப்பு' : 'AI Pacing Note'}
              </span>
              <p className="font-body text-body-sm text-pretty">
                {isTa ? (
                  <>
                    கடினமான தலைப்புகளுக்கு இடையில் 15 நிமிட சிறிய இடைவெளி எடுப்பது நினைவாற்றலை அமைதியாகவும் நிலையாகவும் வைத்திருக்க உதவும்.{' '}
                    <em>மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல.</em>
                  </>
                ) : (
                  <>
                    Short 15-minute breaks between intense topics help keep recall calm and consistent.{' '}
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
