import React, { useState } from 'react';
import { Icon } from './Icon';
import { EditProfilePanel } from './EditProfilePanel';
import { useApp } from '../context/AppContext';
import { MOCK_QUIZ_QUESTIONS } from '../data/initialData';
import { downloadBlankTemplatePdf } from '../lib/pdfGenerator';

export function AppModals() {
  const {
    modal,
    setModal,
    language,
    navigate,
    setMockQuizScore,
    addUploadedSource,
    showToast,
  } = useApp();

  const [quizStep, setQuizStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [selectedFile, setSelectedFile] = useState<string>('');
  const isTa = language === 'ta';

  if (modal.type === 'none') return null;

  const close = () => {
    setModal({ type: 'none' });
    setQuizStep(0);
    setAnswers([]);
    setSelectedFile('');
  };

  const handleLabUpload = (e: React.FormEvent) => {
    e.preventDefault();
    const name = selectedFile.trim() || 'CS304_CPU_Scheduling_Lab.pdf';
    addUploadedSource(name);
    showToast(`Uploaded ${name} and synced to AI Tutor.`);
    close();
  };

  const headerTitle =
    modal.type === 'notifications'
      ? isTa
        ? 'அறிவிப்புகள்'
        : 'Notifications'
      : modal.type === 'edit-profile'
        ? isTa
          ? 'சுயவிவரத்தைத் திருத்து'
          : 'Edit Profile'
        : modal.type === 'mock-test'
          ? isTa
            ? 'வரைபடப் பயிற்சி வினாடி வினா'
            : 'Graph Traversal Mock Quiz'
          : modal.type === 'lab-upload'
            ? isTa
              ? 'ஆய்வக அறிக்கை பதிவேற்றம்'
              : 'Upload OS Lab Report'
            : modal.staffMember?.name || '';

  const headerSub =
    modal.type === 'notifications'
      ? isTa
        ? 'உங்கள் சமீபத்திய தேர்வு மற்றும் AI படிப்பு புதுப்பிப்புகள்'
        : 'Your latest exam and AI study buddy updates'
      : modal.type === 'edit-profile'
        ? isTa
          ? 'உங்கள் பெயர், படம், தொடர்பு எண் மற்றும் மொழியைப் புதுப்பிக்கவும்'
          : 'Update your name, avatar, contact details, and preferred language'
        : modal.type === 'mock-test'
          ? isTa
            ? 'CS301 • 3 கேள்விகள்'
            : 'CS301 • Quick 3-question warm-up'
          : modal.type === 'lab-upload'
            ? 'CS304 • CPU Scheduling PDF Report'
            : modal.staffMember?.roleLine || '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 w-screen h-screen flex flex-col bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background overflow-y-auto"
    >
      {/* Full-Frame Sticky Top Header */}
      <header className="sticky top-0 z-10 w-full bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md border-b border-light-border dark:border-dark-border px-4 sm:px-6 lg:px-10 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={close}
            aria-label={isTa ? 'பின்செல்க' : 'Go back'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border text-light-on-surface dark:text-dark-on-surface hover:bg-light-primary-accent/40 shrink-0"
          >
            <Icon name="arrow_back" />
          </button>
          <div className="flex flex-col min-w-0">
            <h2 className="font-display text-headline-md sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface break-words">
              {headerTitle}
            </h2>
            {headerSub && (
              <span className="font-body text-body-sm text-light-muted dark:text-dark-muted break-words">
                {headerSub}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={close}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface font-label text-label-sm hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle shrink-0"
        >
          <Icon name="close" className="text-title-md" />
          <span className="hidden sm:inline">{isTa ? 'மூடு' : 'Close'}</span>
        </button>
      </header>

      {/* Full-Frame Content Area */}
      <div className="flex-1 w-full px-4 sm:px-6 lg:px-10 py-6 lg:py-8 flex flex-col gap-6">
        {/* Notifications — Full Frame */}
        {modal.type === 'notifications' && (
          <div className="w-full flex flex-col gap-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full">
              <article className="rounded-[20px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-6 flex flex-col justify-between gap-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-[14px] bg-tile-peach flex items-center justify-center shrink-0">
                    <Icon name="event_upcoming" className="text-on-tile text-title-md" />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-block text-[11px] font-semibold uppercase tracking-wide text-light-primary dark:text-dark-primary mb-1">
                      {isTa ? 'தேர்வு அட்டவணை' : 'Exam Schedule'}
                    </span>
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {isTa ? 'CS301 இறுதித் தேர்வு அறை அறிவிக்கப்பட்டது' : 'CS301 Final Exam Hall Assigned'}
                    </h3>
                    <p className="font-body text-body-sm text-light-muted dark:text-dark-muted mt-1.5 leading-relaxed">
                      Main Block B-204 • Seat 18 • Dec 30, 09:30 AM. Arrive 15 minutes early with your campus ID card.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    navigate('exams');
                  }}
                  className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm hover:bg-light-primary-accent/40"
                >
                  <span>{isTa ? 'அட்டவணையைப் பார்' : 'Open Exam Schedule'}</span>
                  <Icon name="arrow_forward" className="text-body-md" />
                </button>
              </article>

              <article className="rounded-[20px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-6 flex flex-col justify-between gap-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-[14px] bg-tile-lavender flex items-center justify-center shrink-0">
                    <Icon name="auto_awesome" className="text-on-tile text-title-md" />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-block text-[11px] font-semibold uppercase tracking-wide text-light-primary dark:text-dark-primary mb-1">
                      {isTa ? 'AI படிப்புப் பரிந்துரை' : 'AI Study Pick'}
                    </span>
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {isTa ? 'புதிய AI படிப்புப் பரிந்துரை தயார்' : 'New AI Study Pick Available'}
                    </h3>
                    <p className="font-body text-body-sm text-light-muted dark:text-dark-muted mt-1.5 leading-relaxed">
                      Pair CS304 Deadlock notes with OSTEP Concurrency chapter for a focused 20-minute revision session.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    navigate('ai-tutor');
                  }}
                  className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm hover:bg-light-primary-accent/40"
                >
                  <span>{isTa ? 'AI ஆசிரியரைத் திற' : 'Open AI Tutor'}</span>
                  <Icon name="arrow_forward" className="text-body-md" />
                </button>
              </article>
            </div>
          </div>
        )}

        {/* Mock Quiz — Full Frame */}
        {modal.type === 'mock-test' && (
          <div className="w-full rounded-[24px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-6 sm:p-8 flex flex-col gap-5 shadow-sm">
            {quizStep < MOCK_QUIZ_QUESTIONS.length ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between font-label text-label-sm text-light-muted dark:text-dark-muted">
                  <span>
                    {isTa
                      ? `கேள்வி ${quizStep + 1} / ${MOCK_QUIZ_QUESTIONS.length}`
                      : `Question ${quizStep + 1} of ${MOCK_QUIZ_QUESTIONS.length}`}
                  </span>
                  <span className="tabular-nums">
                    {Math.round((quizStep / MOCK_QUIZ_QUESTIONS.length) * 100)}%
                  </span>
                </div>
                <p className="font-display text-headline-md">
                  {MOCK_QUIZ_QUESTIONS[quizStep].question}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {MOCK_QUIZ_QUESTIONS[quizStep].options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        const next = [...answers, idx];
                        setAnswers(next);
                        if (quizStep + 1 === MOCK_QUIZ_QUESTIONS.length) {
                          const correct = next.filter(
                            (ans, i) => ans === MOCK_QUIZ_QUESTIONS[i].answer
                          ).length;
                          setMockQuizScore(Math.round((correct / MOCK_QUIZ_QUESTIONS.length) * 100));
                        }
                        setQuizStep(quizStep + 1);
                      }}
                      className="text-left rounded-[14px] border border-light-border dark:border-dark-border bg-light-surface-subtle dark:bg-dark-surface-subtle px-5 py-4 font-body text-body-md hover:border-light-primary dark:hover:border-dark-primary transition-colors"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                <div className="rounded-[20px] bg-tile-lavender text-on-tile p-6 flex items-center justify-between gap-4">
                  <div>
                    <span className="font-label text-label-sm">
                      {isTa ? 'வினாடி வினா முடிந்தது' : 'Quiz Complete'}
                    </span>
                    <div className="font-display text-display-lg tabular-nums">
                      {answers.filter((a, i) => a === MOCK_QUIZ_QUESTIONS[i].answer).length} /{' '}
                      {MOCK_QUIZ_QUESTIONS.length}
                    </div>
                  </div>
                  <Icon name="workspace_premium" className="text-[44px]" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {MOCK_QUIZ_QUESTIONS.map((q, i) => {
                    const right = answers[i] === q.answer;
                    return (
                      <div
                        key={q.id}
                        className="rounded-[14px] border border-light-border dark:border-dark-border p-4 flex flex-col gap-2"
                      >
                        <div className="flex items-center gap-1.5 font-label text-label-sm">
                          <Icon
                            name={right ? 'check_circle' : 'info'}
                            className={
                              right
                                ? 'text-light-success dark:text-dark-success'
                                : 'text-light-warning dark:text-dark-warning'
                            }
                          />
                          <span>
                            Q{i + 1}:{' '}
                            {right
                              ? isTa ? 'சரி' : 'Correct'
                              : isTa ? 'திருப்புதல் பரிந்துரைக்கப்படுகிறது' : 'Review Recommended'}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                          {q.explanation}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={close}
                  className="self-start px-8 py-3 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg"
                >
                  {isTa ? 'முடிந்தது' : 'Done'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Lab Upload — Full Frame */}
        {modal.type === 'lab-upload' && (
          <form
            onSubmit={handleLabUpload}
            className="w-full rounded-[24px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-6 sm:p-10 flex flex-col gap-6 shadow-sm"
          >
            <label className="rounded-[20px] border-2 border-dashed border-light-primary dark:border-dark-primary bg-light-surface-subtle dark:bg-dark-surface-subtle p-10 flex flex-col items-center gap-3 cursor-pointer text-center">
              <Icon name="upload_file" className="text-[44px] text-light-primary dark:text-dark-primary" />
              <span className="font-label text-label-lg break-words">
                {selectedFile ||
                  (isTa ? 'PDF கோப்பைத் தேர்ந்தெடுக்கவும்' : 'Choose a PDF file or use default demo report')}
              </span>
              <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                {isTa
                  ? '10 MB வரையிலான PDF • AI ஆசிரியருடன் தானாக இணைகிறது'
                  : 'PDF up to 10 MB • Syncs automatically with AI Study Buddy'}
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setSelectedFile(file.name);
                }}
              />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="self-start px-8 py-3 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90"
              >
                {isTa ? 'பதிவேற்று & இணை' : 'Upload & Sync PDF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadBlankTemplatePdf(
                    'CS304 OS Lab Report',
                    'CPU Scheduling • Blank printable lab report PDF',
                    'CS304_OS_Lab_Report_Template',
                    ['Student Name', 'Roll No', 'Lab Date', 'Faculty'],
                  );
                  showToast(isTa ? 'வெற்று ஆய்வக PDF பதிவிறக்கப்பட்டது.' : 'Blank lab report PDF downloaded.');
                }}
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full border border-light-border dark:border-dark-border bg-light-surface-subtle dark:bg-dark-surface-subtle font-label text-label-lg hover:opacity-90"
              >
                <Icon name="picture_as_pdf" className="text-title-md text-light-primary dark:text-dark-primary" />
                <span>{isTa ? 'வெற்று PDF பதிவிறக்கு' : 'Download Blank PDF'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Staff Contact — Full Frame */}
        {modal.type === 'staff-contact' && modal.staffMember && (
          <div className="w-full rounded-[24px] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-6 sm:p-10 flex flex-col gap-6 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-body text-body-md">
              <div className="rounded-[16px] bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-4">
                <span className="text-light-muted dark:text-dark-muted text-body-sm block mb-1">
                  {isTa ? 'பாடம்' : 'Subject'}
                </span>
                <span className="font-semibold">{modal.staffMember.subject}</span>
              </div>
              <div className="rounded-[16px] bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-4">
                <span className="text-light-muted dark:text-dark-muted text-body-sm block mb-1">
                  {isTa ? 'சந்திப்பு நேரம்' : 'Office Hours'}
                </span>
                <span className="font-semibold">{modal.staffMember.officeHours}</span>
              </div>
              <div className="rounded-[16px] bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-4">
                <span className="text-light-muted dark:text-dark-muted text-body-sm block mb-1">
                  {isTa ? 'அறை' : 'Location'}
                </span>
                <span className="font-semibold">{modal.staffMember.room}</span>
              </div>
              <div className="rounded-[16px] bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-4">
                <span className="text-light-muted dark:text-dark-muted text-body-sm block mb-1">
                  {isTa ? 'மின்னஞ்சல்' : 'Email'}
                </span>
                <span className="font-semibold break-all">{modal.staffMember.email}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                showToast(`Office-hour request sent to ${modal.staffMember?.name}.`);
                close();
              }}
              className="self-start px-8 py-3 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90"
            >
              {isTa ? 'சந்திப்பு நேரம் கோரவும்' : 'Request Advising Slot'}
            </button>
          </div>
        )}

        {/* Edit Profile — Full Frame */}
        {modal.type === 'edit-profile' && <EditProfilePanel onClose={close} />}
      </div>
    </div>
  );
}
