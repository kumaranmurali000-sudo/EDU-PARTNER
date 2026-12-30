import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useApp } from '../context/AppContext';
import { STUDENT_AVATAR_URL, STUDY_BUDDY_IMAGE_URL } from '../data/initialData';
import { UI_TEXT } from '../data/translations';
import { EmptyPdfButton } from '../components/EmptyPdfButton';
import type { ScreenId, StaffMember } from '../types';

interface FeedbackEntry {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: string;
}

interface HealthPayload {
  ok: boolean;
  version: string;
  aiConfigured: boolean;
  databaseConfigured: boolean;
}

const FEEDBACK_STORAGE_KEY = 'edupredict_about_feedback_v1';

const ABOUT_TEAM: Array<{
  staff: StaffMember;
  avatar?: string;
  bg: string;
  nameTa: string;
  roleTa: string;
}> = [
  {
    bg: 'bg-tile-lavender',
    nameTa: 'முனைவர் ரமேஷ் நாயர்',
    roleTa: 'கல்வித் தலைவர் • CSE',
    staff: {
      id: 'about-ramesh',
      initials: 'RN',
      name: 'Dr. Ramesh Nair',
      roleLine: 'Academic Lead • CSE',
      department: 'CSE',
      subject: 'CS301 Data Structures & Algorithms',
      availability: 'Available',
      officeHours: 'Tue & Thu • 03:00 PM – 05:00 PM',
      email: 'ramesh.nair@campus.edu.in',
      room: 'CSE Block • Cabin 204',
    },
  },
  {
    bg: 'bg-tile-sky',
    nameTa: 'பிரியா வெங்கடேஷ்',
    roleTa: 'வளாக நிர்வாகம் & AI நெறிமுறைகள்',
    staff: {
      id: 'about-priya',
      initials: 'PV',
      name: 'Priya Venkatesh',
      roleLine: 'Campus Admin & AI Ethics',
      department: 'IT',
      subject: 'Academic Governance & AI Transparency',
      availability: 'Office Hours',
      officeHours: 'Mon & Wed • 10:30 AM – 12:30 PM',
      email: 'priya.venkatesh@campus.edu.in',
      room: 'Admin Wing • Room 108',
    },
  },
  {
    avatar: STUDENT_AVATAR_URL,
    bg: 'bg-tile-peach',
    nameTa: 'அனன்யா கிருஷ்ணன்',
    roleTa: 'மாணவர் ஆலோசனைக் குழு',
    staff: {
      id: 'about-ananya',
      initials: 'AK',
      name: 'Ananya Krishnan',
      roleLine: 'Student Advisory Council',
      department: 'CSE',
      subject: 'Peer Mentoring & Study Groups',
      availability: 'Available',
      officeHours: 'Fri • 02:00 PM – 04:00 PM',
      email: 'ananya.k@campus.edu.in',
      room: 'Student Hub • Desk 4',
    },
  },
];

function loadFeedback(): FeedbackEntry[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as FeedbackEntry[]) : [];
  } catch {
    return [];
  }
}

export function AboutUs() {
  const { language, role, navigate, toggleLanguage, setModal, showToast } = useApp();
  const isTa = language === 'ta';
  const t = UI_TEXT[language];

  const [expandedPrinciple, setExpandedPrinciple] = useState<string>('encouraging');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('general');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [entries, setEntries] = useState<FeedbackEntry[]>(loadFeedback);

  useEffect(() => {
    try {
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota errors
    }
  }, [entries]);

  const healthQuery = useQuery<HealthPayload>({
    queryKey: ['about-platform-health'],
    queryFn: async () => {
      const res = await fetch('/api/v1/health');
      if (!res.ok) throw new Error('Status unavailable');
      return res.json() as Promise<HealthPayload>;
    },
    staleTime: 60_000,
    retry: 1,
  });

  const portalTarget: ScreenId =
    role === 'faculty'
      ? 'faculty-dashboard'
      : role === 'admin'
        ? 'admin-dashboard'
        : 'student-dashboard';

  const portalLabel =
    role === 'faculty'
      ? isTa
        ? 'ஆசிரியர் தளத்திற்குச் செல்ல'
        : 'Open Faculty Portal'
      : role === 'admin'
        ? isTa
          ? 'நிர்வாகத் தளத்திற்குச் செல்ல'
          : 'Open Admin Portal'
        : isTa
          ? 'மாணவர் முகப்பைத் திறக்க'
          : 'Explore Student Portal';

  const stats = [
    {
      id: 'students',
      label: isTa ? 'செயலில் உள்ள மாணவர்கள்' : 'Active Students',
      value: '2,480+',
      sub: isTa ? 'கல்வி விவரங்களைப் பார்க்க →' : 'View academic overview →',
      icon: 'school',
      bg: 'bg-tile-lavender',
      onClick: () => navigate(role === 'student' ? 'academic' : 'faculty-dashboard'),
    },
    {
      id: 'departments',
      label: isTa ? 'துறைகள்' : 'Departments',
      value: '8',
      sub: isTa ? 'ஆசிரியர் அடைவைப் பார்க்க →' : 'Open staff directory →',
      icon: 'apartment',
      bg: 'bg-tile-sky',
      onClick: () => navigate(role === 'admin' ? 'departments' : 'staff'),
    },
    {
      id: 'bilingual',
      label: isTa ? 'இருமொழி ஆதரவு' : 'Bilingual Support',
      value: isTa ? 'தமிழ் / EN' : 'EN / தமிழ்',
      sub: isTa ? 'ஆங்கிலத்திற்கு மாற்ற கிளிக் செய்க' : 'Click to switch to Tamil',
      icon: 'translate',
      bg: 'bg-tile-mint',
      onClick: () => {
        toggleLanguage();
        showToast(
          language === 'en'
            ? 'மொழி தமிழாக மாற்றப்பட்டது.'
            : 'Language switched to English.'
        );
      },
    },
    {
      id: 'transparency',
      label: isTa ? 'AI வெளிப்படைத்தன்மை' : 'AI Transparency',
      value: '100%',
      sub: isTa ? 'GPA கணிப்பைத் திறக்க →' : 'Inspect GPA estimates →',
      icon: 'verified_user',
      bg: 'bg-tile-peach',
      onClick: () => navigate('predictions'),
    },
  ];

  const principles = [
    {
      id: 'encouraging',
      icon: 'favorite',
      title: isTa ? 'ஊக்குவிக்கும், தண்டிக்கும் அல்ல' : 'Encouraging, Never Punitive',
      description: isTa
        ? 'மாணவர்களை குறைவாக மதிப்பிடுவதற்குப் பதிலாக, செயல்படுத்தக்கூடிய கவனம் செலுத்தும் பகுதிகள் மற்றும் படிப்பு நேரங்களை முன்னிலைப்படுத்துகிறோம்.'
        : 'We highlight actionable Focus Areas and balanced study blocks instead of labeling students negatively.',
      example: isTa
        ? 'எ.கா: "கணினி வலையமைப்பில் இன்று 15 நிமிட திருப்புதல் உங்கள் GPA இலக்கை நிலையாக வைத்திருக்கும்."'
        : 'Example: "One 15-minute revision in Computer Networks today keeps your GPA momentum steady."',
      cta: isTa ? 'நலன் & கவனத்தைத் திறக்க' : 'Open Wellbeing',
      onAction: () => navigate('wellbeing'),
      tint: 'bg-tile-pink text-on-tile',
    },
    {
      id: 'transparent',
      icon: 'auto_awesome',
      title: isTa ? 'வெளிப்படையான AI மதிப்பீடுகள்' : 'Transparent AI Estimates',
      description: isTa
        ? 'ஒவ்வொரு GPA கணிப்பும் தொழில் பொருத்தமும் ஒரு ஆலோசனை மதிப்பீடாகவே தெளிவாகக் குறிக்கப்படும், உத்தரவாதமாக அல்ல.'
        : 'Every GPA simulation and career match is clearly marked as an advisory estimate, never a guarantee.',
      example: isTa
        ? 'ஒவ்வொரு கணிப்பு அட்டையும் நம்பிக்கை வரம்பு மற்றும் முக்கிய காரணிகளை வெளிப்படையாகக் காட்டுகிறது.'
        : 'Every forecast card clearly displays confidence range, model factors, and "Estimate, not a guarantee".',
      cta: isTa ? 'GPA கணிப்பைத் திறக்க' : 'Open Predictions',
      onAction: () => navigate('predictions'),
      tint: 'bg-tile-lavender text-on-tile',
    },
    {
      id: 'bilingual',
      icon: 'accessibility_new',
      title: isTa ? 'அணுகக்கூடிய & இருமொழி' : 'Accessible & Bilingual',
      description: isTa
        ? 'உடனடி ஆங்கிலம் / தமிழ் மாற்றம், தெளிவான எழுத்து அமைப்பு, மற்றும் வசதியான ஒளி / இருள் தீம்களுடன் உருவாக்கப்பட்டுள்ளது.'
        : 'Built with high-contrast WCAG AA typography, instant English/Tamil switching, and comfortable light & dark themes.',
      example: isTa
        ? 'இப்போதே மொழியை மாற்றி அனைத்துப் பக்கங்களிலும் தமிழில் பயன்படுத்தலாம்.'
        : 'Switch between English and Tamil instantly across navigation, dashboards, and AI tutoring.',
      cta: isTa ? 'Switch to English' : 'தமிழுக்கு மாற்றவும்',
      onAction: () => {
        toggleLanguage();
        showToast(
          language === 'en'
            ? 'மொழி தமிழாக மாற்றப்பட்டது.'
            : 'Language switched to English.'
        );
      },
      tint: 'bg-tile-mint text-on-tile',
    },
  ];

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMsg = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMsg) {
      setFormError(
        isTa
          ? 'தயவுசெய்து பெயர், மின்னஞ்சல் மற்றும் செய்தி அனைத்தையும் நிரப்பவும்.'
          : 'Please fill in your name, email, and message.'
      );
      return;
    }

    if (!trimmedEmail.includes('@')) {
      setFormError(
        isTa
          ? 'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.'
          : 'Please enter a valid email address.'
      );
      return;
    }

    const entry: FeedbackEntry = {
      id: `fb-${Date.now()}`,
      name: trimmedName,
      email: trimmedEmail,
      topic,
      message: trimmedMsg,
      createdAt: new Date().toLocaleString(isTa ? 'ta-IN' : 'en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    };

    setEntries((prev) => [entry, ...prev].slice(0, 8));
    setName('');
    setEmail('');
    setMessage('');
    setFormError(null);
    showToast(
      isTa
        ? 'உங்கள் கருத்து பாதுகாப்பாகப் பதிவு செய்யப்பட்டது!'
        : 'Your feedback has been saved successfully!'
    );
  };

  const handleDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
    showToast(isTa ? 'செய்தி நீக்கப்பட்டது.' : 'Message removed.');
  };

  return (
    <div className="w-full min-w-0 flex flex-col gap-6">
      {/* Full-Width Landscape Hero Banner */}
      <section className="w-full min-w-0 rounded-card bg-tile-lavender text-on-tile p-5 sm:p-6 lg:p-8 flex flex-col md:flex-row items-stretch md:items-center gap-6">
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="font-display text-display-lg leading-tight break-words">
              {t.aboutTitle}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface/85 text-light-primary font-label text-label-sm whitespace-nowrap shrink-0">
              <Icon name="auto_awesome" className="text-body-md shrink-0" />
              <span>
                {healthQuery.data?.version
                  ? `v${healthQuery.data.version.split('-')[0]}`
                  : isTa
                    ? 'வளாகத் தளம்'
                    : 'Campus Platform'}
              </span>
            </span>
          </div>

          <p className="font-headline text-headline-md text-on-tile/90 w-full leading-snug">
            {isTa
              ? 'தேர்வு வாரத்திற்கு முன்பே ஒவ்வொரு மாணவரும் சிறந்து விளங்க உதவுகிறோம்'
              : 'Helping every student thrive before exam week'}
          </p>

          <p className="font-body text-body-md text-on-tile/80 w-full leading-relaxed">
            {isTa
              ? 'உயர்கல்வி வளாகங்களுக்காக உருவாக்கப்பட்ட Edu Partner, GPA கணிப்புகள், இருமொழி படிப்புத் துணை AI ஆசிரியர், மற்றும் மாணவர் நலன் ஆதரவை ஒரே அமைதியான தளத்தில் இணைக்கிறது.'
              : 'Built for higher-education campuses, Edu Partner brings together GPA forecasts, bilingual Study Buddy tutoring, and wellbeing support in one calm landscape workspace.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate(portalTarget)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap hover:opacity-90 transition-opacity"
            >
              <span>{portalLabel}</span>
              <Icon name="arrow_forward" className="text-title-md shrink-0" />
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(
                  portalTarget === 'faculty-dashboard'
                    ? 'admin-dashboard'
                    : 'faculty-dashboard'
                )
              }
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-surface text-on-tile border border-light-border font-label text-label-lg whitespace-nowrap hover:bg-light-surface-subtle transition-colors"
            >
              <Icon name="switch_account" className="text-title-md shrink-0" />
              <span>
                {portalTarget === 'faculty-dashboard'
                  ? isTa
                    ? 'நிர்வாகத் தளத்திற்குச் செல்க'
                    : 'Open Admin Portal'
                  : isTa
                    ? 'ஆசிரியர் தளத்திற்குச் செல்க'
                    : 'Open Faculty Portal'}
              </span>
            </button>
          </div>

          {/* Quick Jump Shortcuts */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-on-tile/10 font-label text-label-sm">
            <span className="text-on-tile/70">
              {isTa ? 'விரைவு அணுகல்:' : 'Quick Links:'}
            </span>
            <button
              type="button"
              onClick={() => navigate('ai-tutor')}
              className="inline-flex items-center gap-1 text-light-primary hover:underline"
            >
              <Icon name="smart_toy" className="text-body-md" />
              <span>{t.navTutor}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('exams')}
              className="inline-flex items-center gap-1 text-light-primary hover:underline"
            >
              <Icon name="event_upcoming" className="text-body-md" />
              <span>{t.navExams}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('staff')}
              className="inline-flex items-center gap-1 text-light-primary hover:underline"
            >
              <Icon name="badge" className="text-body-md" />
              <span>{t.navStaff}</span>
            </button>
          </div>
        </div>

        <div className="w-full md:w-[320px] lg:w-[400px] xl:w-[460px] shrink-0 rounded-card overflow-hidden bg-light-surface/40 shadow-sm aspect-video">
          <img
            src={STUDY_BUDDY_IMAGE_URL}
            alt={isTa ? 'Edu Partner படிப்புத் துணை' : 'Edu Partner study buddy'}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center block"
          />
        </div>
      </section>

      {/* Interactive Landscape Stat Strips */}
      <section
        aria-label={isTa ? 'வளாக புள்ளிவிவரங்கள்' : 'Campus highlights'}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 w-full min-w-0"
      >
        {stats.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`text-left rounded-card ${item.bg} text-on-tile p-4 sm:p-5 flex items-center gap-4 min-w-0 hover:shadow-md transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary`}
          >
            <div className="w-12 h-12 rounded-2xl bg-light-surface/80 text-on-tile flex items-center justify-center shrink-0">
              <Icon name={item.icon} className="text-headline-md" />
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-on-tile/80 leading-snug">
                {item.label}
              </span>
              <span className="font-display text-headline-lg leading-tight tabular-nums whitespace-nowrap">
                {item.value}
              </span>
              <span className="font-body text-body-sm text-on-tile/75 leading-snug">
                {item.sub}
              </span>
            </div>
          </button>
        ))}
      </section>

      {/* Live Campus Readiness Row */}
      <section className="w-full min-w-0 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-tile-mint text-on-tile flex items-center justify-center shrink-0">
              <Icon name="check_circle" className="text-title-md text-light-success" />
            </div>
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {isTa ? 'Edu Partner தளம் தயாராக உள்ளது' : 'Campus Platform Readiness'}
              </h2>
              <p className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                {healthQuery.isLoading
                  ? isTa
                    ? 'நிலை சரிபார்க்கப்படுகிறது...'
                    : 'Checking live platform status...'
                  : healthQuery.isError
                    ? isTa
                      ? 'முன்னோட்ட பயன்முறை செயலில் உள்ளது'
                      : 'Preview mode active — core workspace ready'
                    : isTa
                      ? `பதிப்பு ${healthQuery.data?.version} • தரவுத்தளம்: ${healthQuery.data?.databaseConfigured ? 'இணைக்கப்பட்டுள்ளது' : 'தயார்'} • AI: ${healthQuery.data?.aiConfigured ? 'செயலில்' : 'ஆஃப்லைன்'}`
                      : `Version ${healthQuery.data?.version} • Database: ${healthQuery.data?.databaseConfigured ? 'Connected' : 'Ready'} • AI Tutor: ${healthQuery.data?.aiConfigured ? 'Active' : 'Offline'}`}
              </p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            healthQuery.refetch();
            showToast(isTa ? 'தள நிலை புதுப்பிக்கப்பட்டது.' : 'Platform status refreshed.');
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border border-light-border dark:border-dark-border bg-light-surface-subtle dark:bg-dark-surface-subtle font-label text-label-sm whitespace-nowrap hover:opacity-90 transition-opacity shrink-0"
        >
          <Icon name="refresh" className={`text-body-md ${healthQuery.isFetching ? 'animate-spin' : ''}`} />
          <span>{isTa ? 'நிலையைப் புதுப்பி' : 'Refresh Status'}</span>
        </button>
      </section>

      {/* Our Design Principles — Interactive Landscape Rows */}
      <section className="w-full min-w-0 flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-headline text-headline-lg text-light-on-background dark:text-dark-on-background">
            {isTa ? 'எங்கள் வடிவமைப்புக் கோட்பாடுகள்' : 'Our Design Principles'}
          </h2>
          <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
            {isTa
              ? 'விரித்துப் பார்க்க எந்த வரிசையையும் கிளிக் செய்க • மதிப்பீடு, உத்தரவாதம் அல்ல'
              : 'Click any row to explore • Estimate, not a guarantee'}
          </span>
        </div>

        <div className="flex flex-col gap-3 w-full min-w-0">
          {principles.map((item) => {
            const isOpen = expandedPrinciple === item.id;
            return (
              <article
                key={item.id}
                className="w-full min-w-0 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border overflow-hidden shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setExpandedPrinciple(isOpen ? '' : item.id)}
                  aria-expanded={isOpen}
                  className="w-full p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 text-left hover:bg-light-surface-subtle/50 dark:hover:bg-dark-surface-subtle/40 transition-colors"
                >
                  <div className={`w-12 h-12 rounded-2xl ${item.tint} flex items-center justify-center shrink-0`}>
                    <Icon name={item.icon} className="text-headline-md" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col lg:flex-row lg:items-center gap-1 lg:gap-6">
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface lg:w-[270px] shrink-0 leading-snug">
                      {item.title}
                    </h3>
                    <p className="font-body text-body-md text-light-muted dark:text-dark-muted flex-1 min-w-0 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <Icon
                    name={isOpen ? 'expand_less' : 'expand_more'}
                    className="text-headline-md text-light-muted dark:text-dark-muted shrink-0 self-end sm:self-center"
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-2 border-t border-light-border dark:border-dark-border bg-light-surface-subtle/40 dark:bg-dark-surface-subtle/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                      {item.example}
                    </p>
                    <button
                      type="button"
                      onClick={item.onAction}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap hover:opacity-90 shrink-0"
                    >
                      <span>{item.cta}</span>
                      <Icon name="arrow_forward" className="text-body-md" />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Academic & Product Team — Clickable Full-Frame Contact */}
      <section className="w-full min-w-0 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-headline-lg text-light-on-background dark:text-dark-on-background">
            {isTa ? 'கல்வி & தயாரிப்புக் குழு' : 'Academic & Product Team'}
          </h2>
          <button
            type="button"
            onClick={() => navigate('staff')}
            className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
          >
            <span>{isTa ? 'அனைத்து ஆசிரியர்களையும் பார்க்க' : 'View Full Staff Directory'}</span>
            <Icon name="arrow_forward" className="text-body-md" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 w-full min-w-0">
          {ABOUT_TEAM.map((member) => (
            <button
              key={member.staff.id}
              type="button"
              onClick={() => setModal({ type: 'staff-contact', staffMember: member.staff })}
              className="text-left w-full min-w-0 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-4 sm:p-5 flex items-center gap-4 shadow-sm hover:border-light-primary dark:hover:border-dark-primary transition-colors"
            >
              {member.avatar ? (
                <img
                  src={member.avatar}
                  alt={isTa ? member.nameTa : member.staff.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full object-cover border border-light-border shrink-0"
                />
              ) : (
                <div
                  className={`w-14 h-14 rounded-full ${member.bg} text-on-tile flex items-center justify-center font-label text-label-lg shrink-0`}
                >
                  {member.staff.initials}
                </div>
              )}
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface leading-snug">
                  {isTa ? member.nameTa : member.staff.name}
                </h3>
                <p className="font-body text-body-sm text-light-muted dark:text-dark-muted leading-snug">
                  {isTa ? member.roleTa : member.staff.roleLine}
                </p>
                <span className="font-label text-label-sm text-light-primary dark:text-dark-primary pt-1">
                  {isTa ? 'தொடர்பு விவரம் →' : 'View contact & office hours →'}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Working Campus Feedback / Contact Section — Landscape 2-Column */}
      <section className="w-full min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleFeedbackSubmit}
          className="lg:col-span-7 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-5 sm:p-6 flex flex-col gap-4 shadow-sm"
        >
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              {isTa ? 'எங்களைத் தொடர்பு கொள்ள / கருத்து' : 'Share Feedback or Contact Us'}
            </h2>
            <p className="font-body text-body-sm text-light-muted dark:text-dark-muted">
              {isTa
                ? 'புதிய அம்ச யோசனைகள் அல்லது உதவிகளுக்கு ஒரு செய்தி அனுப்பவும்.'
                : 'Send suggestions, accessibility requests, or campus support questions.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isTa ? 'உங்கள் பெயர்' : 'Your name'}
              aria-label={isTa ? 'உங்கள் பெயர்' : 'Your name'}
              className="px-3.5 py-2.5 rounded-input bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isTa ? 'மின்னஞ்சல்' : 'Campus email'}
              aria-label={isTa ? 'மின்னஞ்சல்' : 'Campus email'}
              className="px-3.5 py-2.5 rounded-input bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            />
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              aria-label={isTa ? 'தலைப்பு' : 'Topic'}
              className="px-3.5 py-2.5 rounded-input bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
            >
              <option value="general">{isTa ? 'பொதுக் கருத்து' : 'General Feedback'}</option>
              <option value="academics">{isTa ? 'கல்வி & GPA' : 'Academics & GPA'}</option>
              <option value="tamil">{isTa ? 'தமிழ் / அணுகல்' : 'Tamil & Accessibility'}</option>
            </select>
          </div>

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            placeholder={
              isTa
                ? 'உங்கள் கருத்து அல்லது கேள்வியை இங்கே எழுதவும்...'
                : 'Write your feedback or question here...'
            }
            aria-label={isTa ? 'செய்தி' : 'Message'}
            className="w-full px-3.5 py-2.5 rounded-input bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary resize-y"
          />

          {formError && (
            <p className="font-body text-body-sm text-light-danger dark:text-dark-danger">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
              {isTa
                ? 'உங்கள் உலாவியில் உடனடியாக சேமிக்கப்படும்.'
                : 'Saved locally in your browser so you can review it anytime.'}
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              <Icon name="send" className="text-body-md" />
              <span>{isTa ? 'செய்தி அனுப்பு' : 'Send Feedback'}</span>
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-5 sm:p-6 flex flex-col gap-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {isTa ? 'நீங்கள் அனுப்பிய செய்திகள்' : 'Your Submitted Notes'}
            </h3>
            <span className="font-label text-label-sm text-light-muted dark:text-dark-muted tabular-nums">
              {entries.length}
            </span>
          </div>

          {entries.length === 0 ? (
            <div className="flex-1 min-h-[140px] rounded-input bg-light-surface-subtle dark:bg-dark-surface-subtle border border-dashed border-light-border dark:border-dark-border p-4 flex flex-col items-center justify-center text-center gap-2.5">
              <Icon name="inbox" className="text-headline-md text-light-muted dark:text-dark-muted" />
              <p className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                {isTa
                  ? 'இன்னும் செய்திகள் இல்லை. இடதுபுற படிவத்தைப் பயன்படுத்தி அனுப்பவும்.'
                  : 'No messages yet. Use the form on the left to submit your first note.'}
              </p>
              <EmptyPdfButton
                title="Campus Feedback Sheet"
                subtitle="Blank printable feedback & support form PDF"
                filename="EduPartner_Feedback_Template"
                fields={['Name', 'Email', 'Topic', 'Date']}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 max-h-[260px] overflow-y-auto pr-1">
              {entries.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-input bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border p-3 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      {entry.name} • {entry.topic}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry.id)}
                      aria-label={isTa ? 'செய்தியை நீக்கு' : 'Delete message'}
                      className="text-light-muted dark:text-dark-muted hover:text-light-danger shrink-0"
                    >
                      <Icon name="delete" className="text-body-md" />
                    </button>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface/85 dark:text-dark-on-surface/85 leading-snug">
                    {entry.message}
                  </p>
                  <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                    {entry.createdAt}
                  </span>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
