import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../components/Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { STUDY_BUDDY_IMAGE_URL } from '../data/initialData';
import { UI_TEXT } from '../data/translations';
import type { UserRole } from '../types';

const ROLE_EMAILS: Record<UserRole, string> = {
  student: 'ananya.krishnan@edupredict.edu',
  faculty: 'ramesh.nair@edupredict.edu',
  admin: 'admin.office@edupredict.edu',
};

export function LoginScreen() {
  const { t: ti } = useTranslation();
  const { language, darkMode, toggleDarkMode, toggleLanguage, setRole, showToast } = useApp();
  const {
    firebaseUser,
    appUser,
    signingIn,
    signingInProvider,
    authProvider,
    authError,
    signIn,
    signInFacebook,
    signOutUser,
    clearAuthError,
  } = useAuth();
  const t = UI_TEXT[language];
  const isTa = language === 'ta';

  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [email, setEmail] = useState(ROLE_EMAILS.student);
  const [password, setPassword] = useState('••••••••••');
  const [showPw, setShowPw] = useState(false);
  const [careerIndex, setCareerIndex] = useState(0);

  const careerMilestones = isTa
    ? [
        { icon: 'rocket_launch', title: 'வேலைவாய்ப்புத் தயார்நிலை', sub: 'சரிபார்க்கப்பட்ட திறன் பேட்ஜ்கள் & நேர்காணல் பயிற்சி' },
        { icon: 'trending_up', title: 'GPA வளர்ச்சிப் பாதை', sub: 'ஒவ்வொரு பருவத்திலும் தெளிவான மதிப்பீடுகள்' },
        { icon: 'workspace_premium', title: 'தொழில் DNA & விண்ணப்பம்', sub: 'நிறுவனங்களுக்குத் தயாரான சுயவிவரம்' },
      ]
    : [
        { icon: 'rocket_launch', title: 'Placement Readiness', sub: 'Verified skill badges & interview confidence' },
        { icon: 'trending_up', title: 'GPA Growth Tracker', sub: 'Clear forecasts every single semester' },
        { icon: 'workspace_premium', title: 'Career DNA Resume', sub: 'Placement-ready profiles built automatically' },
      ];

  useEffect(() => {
    const id = window.setInterval(() => {
      setCareerIndex((prev) => (prev + 1) % 3);
    }, 3600);
    return () => window.clearInterval(id);
  }, []);

  const activeMilestone = careerMilestones[careerIndex];

  const handleRolePick = (r: UserRole) => {
    setSelectedRole(r);
    setEmail(ROLE_EMAILS[r]);
  };

  const handleGoogleSignIn = async () => {
    const user = await signIn();
    if (user) {
      showToast(`Welcome back, ${user.fullName} (${user.role})`);
      setRole(user.role, true);
    }
  };

  const handleFacebookSignIn = async () => {
    const user = await signInFacebook();
    if (user) {
      showToast(`Welcome back, ${user.fullName} (${user.role})`);
      setRole(user.role, true);
    }
  };

  const roleDisplayName = (r: UserRole, tamil: boolean) =>
    r === 'student'
      ? tamil
        ? 'மாணவர்கள்'
        : 'Students'
      : r === 'faculty'
        ? tamil
          ? 'ஆசிரியர்கள்'
          : 'Staff'
        : tamil
          ? 'நிர்வாகி'
          : 'Admin';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    showToast(
      isTa
        ? `${roleDisplayName(selectedRole, true)} டெமோ தளம் திறக்கப்பட்டது`
        : `Entered ${roleDisplayName(selectedRole, false)} demo workspace`,
    );
    setRole(selectedRole, true);
  };

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-clip bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background">
      {/* Delicate Career & Education Background Micro-Designs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {/* Subtle Dot Grid Pattern */}
        <div
          className="absolute inset-0 opacity-[0.38] dark:opacity-[0.16]"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(124, 92, 214, 0.35) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* Soft Pastel Corner Glows */}
        <div className="absolute -top-28 -left-24 w-80 h-80 rounded-full bg-tile-lavender/70 dark:bg-dark-primary/15 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-tile-sky/65 dark:bg-dark-secondary/12 blur-3xl" />
        <div className="absolute top-1/3 -right-20 w-64 h-64 rounded-full bg-tile-mint/45 dark:bg-dark-success/10 blur-3xl" />
        <div className="absolute bottom-1/4 -left-16 w-56 h-56 rounded-full bg-tile-peach/45 dark:bg-dark-warning/10 blur-3xl" />

        {/* Small Floating Academic & Career Icons / Shapes */}
        <span className="career-float absolute top-[14%] left-[4%] text-light-primary/25 dark:text-dark-primary/25">
          <Icon name="school" className="text-[28px]" />
        </span>
        <span className="career-float-slow absolute top-[22%] right-[6%] text-light-secondary/25 dark:text-dark-secondary/25">
          <Icon name="auto_awesome" className="text-[24px]" />
        </span>
        <span className="career-float-delay absolute top-[48%] left-[2%] text-light-success/25 dark:text-dark-success/25">
          <Icon name="menu_book" className="text-[26px]" />
        </span>
        <span className="career-float absolute bottom-[18%] left-[8%] text-light-warning/25 dark:text-dark-warning/25">
          <Icon name="lightbulb" className="text-[24px]" />
        </span>
        <span className="career-float-slow absolute top-[10%] left-[44%] text-light-primary/20 dark:text-dark-primary/20">
          <Icon name="trending_up" className="text-[24px]" />
        </span>
        <span className="career-float-delay absolute bottom-[12%] right-[9%] text-light-primary/25 dark:text-dark-primary/25">
          <Icon name="workspace_premium" className="text-[28px]" />
        </span>
        <span className="career-float absolute top-[64%] right-[3%] text-light-secondary/25 dark:text-dark-secondary/25">
          <Icon name="rocket_launch" className="text-[22px]" />
        </span>
        <span className="career-float-slow absolute bottom-[7%] left-[48%] text-light-success/25 dark:text-dark-success/20">
          <Icon name="verified" className="text-[22px]" />
        </span>

        {/* Tiny Geometric Accent Rings & Sparkles */}
        <span className="career-float-delay absolute top-[32%] left-[12%] w-4 h-4 rounded-full border-2 border-light-primary/20 dark:border-dark-primary/20" />
        <span className="career-float absolute top-[76%] left-[24%] w-3 h-3 rounded-sm rotate-45 bg-light-primary/15 dark:bg-dark-primary/20" />
        <span className="career-float-slow absolute top-[16%] right-[22%] w-5 h-5 rounded-full border-2 border-light-secondary/20 dark:border-dark-secondary/20" />
        <span className="career-float-delay absolute bottom-[26%] right-[26%] w-2.5 h-2.5 rounded-full bg-light-success/25 dark:bg-dark-success/25" />
        <span className="career-float absolute top-[8%] right-[36%] w-2 h-2 rounded-full bg-light-warning/30 dark:bg-dark-warning/25" />
        <span className="career-float-slow absolute bottom-[38%] left-[46%] w-3.5 h-3.5 rounded-full border border-light-primary/20 dark:border-dark-primary/20" />
      </div>

      {/* Minimal Auth Header */}
      <header className="relative z-10 h-16 px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-base w-full max-w-none">
        <div className="flex items-center gap-md">
          <div className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
            <Icon name="auto_awesome" />
          </div>
          <div className="flex flex-col">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Edu Partner
            </span>
            <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
              {ti('brandTagline')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-sm">
          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-xs px-md py-sm rounded-full bg-light-surface-subtle text-light-on-surface-subtle dark:bg-dark-surface-subtle dark:text-dark-on-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm hover:bg-light-primary-accent dark:hover:bg-dark-primary-accent transition-colors"
          >
            <Icon name="translate" className="text-body-md" />
            <span>EN / தமிழ்</span>
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle dark mode"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle transition-colors"
          >
            <Icon name={darkMode ? 'light_mode' : 'dark_mode'} className="text-title-md" />
          </button>
        </div>
      </header>

      {/* Full-Width Landscape Auth Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-base lg:p-xl">
        <div className="w-full max-w-none px-0 lg:px-4 grid grid-cols-1 lg:grid-cols-12 gap-xl items-stretch">
          {/* Left 5 Columns: Friendly Study Buddy Welcome with Subtle Career Micro-Animations */}
          <section className="relative overflow-hidden career-fade-up lg:col-span-5 rounded-card bg-tile-lavender text-on-tile p-xl lg:p-2xl flex flex-col justify-between gap-lg">
            {/* Subtle decorative floating career icons in card corners */}
            <span
              aria-hidden="true"
              className="career-float pointer-events-none hidden sm:flex items-center justify-center w-9 h-9 rounded-full bg-light-surface/75 text-light-primary shadow-sm absolute top-4 right-4 z-10"
            >
              <Icon name="rocket_launch" className="text-title-md" />
            </span>
            <span
              aria-hidden="true"
              className="career-float-slow pointer-events-none hidden sm:flex items-center justify-center w-8 h-8 rounded-full bg-tile-mint/90 text-light-success shadow-sm absolute top-14 left-3 z-10"
            >
              <Icon name="workspace_premium" className="text-body-md" />
            </span>

            <div className="flex flex-col gap-base relative z-0">
              <div className="w-full rounded-card overflow-hidden bg-light-surface/40 shadow-sm aspect-video relative">
                <img
                  src={STUDY_BUDDY_IMAGE_URL}
                  alt="Edu Partner study buddy owl illustration"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center block"
                />
                {/* Tiny corner animated career pill badge (never covers the owl) */}
                <div className="career-float-delay hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface/90 text-on-tile shadow-sm absolute bottom-2.5 right-2.5 font-label text-[11px]">
                  <Icon name="trending_up" className="text-body-sm text-light-success" />
                  <span>{isTa ? 'தொழில் வளர்ச்சி' : 'Career Growth'}</span>
                </div>
              </div>
              <h1 className="font-display text-display-lg text-on-tile text-balance">
                {t.loginWelcome}
              </h1>
              <p className="font-body text-body-md text-on-tile/85 text-pretty">
                {isTa
                  ? 'GPA கணிப்புகள், இருமொழி AI ஆசிரியர் மற்றும் வேலைவாய்ப்புத் தயார்நிலைக்கு உங்கள் அமைதியான கல்வித் துணை.'
                  : 'Your calm, data-first academic companion for GPA insights, bilingual AI tutoring, and placement readiness.'}
              </p>
            </div>

            {/* Animated Career Milestone Ticker */}
            <div className="rounded-input bg-light-surface/75 backdrop-blur-sm border border-light-border/70 p-3.5 flex flex-col gap-2.5">
              <div
                key={careerIndex}
                className="career-fade-up flex items-center gap-3 min-w-0"
              >
                <div className="w-9 h-9 rounded-full bg-tile-sky text-light-secondary flex items-center justify-center shrink-0">
                  <Icon name={activeMilestone.icon} className="text-title-md" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-label text-label-sm text-on-tile truncate">
                    {activeMilestone.title}
                  </p>
                  <p className="font-body text-body-sm text-on-tile/75 truncate">
                    {activeMilestone.sub}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                  {[0, 1, 2].map((dot) => (
                    <span
                      key={dot}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        careerIndex === dot
                          ? 'w-4 bg-light-primary'
                          : 'w-1.5 bg-light-primary/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="w-full h-1.5 rounded-full bg-light-primary/15 overflow-hidden">
                <div
                  className="career-progress-shimmer h-full rounded-full transition-all duration-700"
                  style={{ width: `${((careerIndex + 1) / 3) * 100}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-sm font-label text-label-sm">
              <div className="flex items-center gap-sm">
                <Icon name="monitoring" className="text-title-md text-light-primary" />
                <span>
                  {isTa ? 'GPA & தேர்வு கணிப்புகள்' : 'What-If GPA & Exam Forecasts'}
                </span>
              </div>
              <div className="flex items-center gap-sm">
                <Icon name="smart_toy" className="text-title-md text-light-primary" />
                <span>Study Buddy AI Tutor (EN / தமிழ்)</span>
              </div>
              <div className="flex items-center gap-sm">
                <Icon name="business_center" className="text-title-md text-light-primary" />
                <span>
                  {isTa ? 'வேலைவாய்ப்பு & தொழில் தயார்நிலை' : 'Placement Hub & Career DNA'}
                </span>
              </div>
            </div>
          </section>

          {/* Right 7 Columns: Auth Form with Social Sign-In Underneath */}
          <section className="career-fade-up lg:col-span-7 rounded-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border p-xl lg:p-2xl shadow-sm flex flex-col justify-center gap-lg">
            <div className="flex flex-col gap-xs">
              <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                {t.loginHeading}
              </h2>
              <p className="font-body text-body-md text-light-muted dark:text-dark-muted">
                {isTa
                  ? 'மாணவர்கள், ஆசிரியர்கள் மற்றும் நிர்வாகி — மூன்றும் இந்த டெமோ கணக்கிலேயே முழுமையாக வேலை செய்யும்.'
                  : 'Students, Staff, and Admin — all three portals work live inside the demo account.'}
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-input border border-light-danger/40 bg-tile-pink/50 text-on-tile px-md py-sm flex flex-col gap-2 font-body text-body-sm"
              >
                <div className="flex items-start justify-between gap-sm">
                  <span className="leading-snug">{authError}</span>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="font-label text-label-sm underline shrink-0"
                  >
                    {isTa ? 'மூடு' : 'Dismiss'}
                  </button>
                </div>
                {authError.includes('Facebook Sign-In is not enabled') && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-on-tile/15">
                    <span className="font-mono text-[11px] break-all opacity-90">
                      https://gothic-journey-v6t0w.firebaseapp.com/__/auth/handler
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText('https://gothic-journey-v6t0w.firebaseapp.com/__/auth/handler')
                          .then(() =>
                            showToast(
                              isTa
                                ? 'Facebook Redirect URI நகலெடுக்கப்பட்டது!'
                                : 'Facebook Redirect URI copied!',
                            ),
                          )
                          .catch(() => {});
                      }}
                      className="px-2.5 py-1 rounded-full bg-light-surface text-on-tile border border-light-border font-label text-[11px] hover:bg-light-surface-subtle shrink-0"
                    >
                      {isTa ? 'URI நகலெடு' : 'Copy URI'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {firebaseUser && appUser && (
              <div className="rounded-card bg-tile-mint text-on-tile p-base flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                <div className="flex flex-col">
                  <span className="font-label text-label-sm">
                    {ti('signedInAs')}
                    {authProvider === 'google'
                      ? ' • Google'
                      : authProvider === 'facebook'
                        ? ' • Facebook'
                        : ''}
                  </span>
                  <span className="font-title text-title-md">{appUser.fullName}</span>
                  <span className="font-body text-body-sm">
                    {appUser.email} · {ti('roleLabel')}: {appUser.role}
                  </span>
                </div>
                <div className="flex items-center gap-sm">
                  <button
                    type="button"
                    onClick={() => setRole(appUser.role, true)}
                    className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-sm"
                  >
                    {isTa ? 'முகப்பைத் திறக்க' : 'Open Dashboard'}
                  </button>
                  <button
                    type="button"
                    onClick={signOutUser}
                    className="px-md py-sm rounded-full bg-light-surface text-light-on-surface border border-light-border font-label text-label-sm"
                  >
                    {ti('signOut')}
                  </button>
                </div>
              </div>
            )}

            {/* Role Selector */}
            <div className="grid grid-cols-3 gap-sm p-1 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border">
              {(['student', 'faculty', 'admin'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRolePick(r)}
                  className={`py-sm rounded-full font-label text-label-sm capitalize transition-colors ${
                    selectedRole === r
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-subtle dark:text-dark-on-surface-subtle'
                  }`}
                >
                  {roleDisplayName(r, isTa)}
                </button>
              ))}
            </div>

            {/* Primary Email & Password Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-base">
              <div className="flex flex-col gap-xs">
                <label htmlFor="email-input" className="font-label text-label-sm">
                  {isTa ? 'வளாக மின்னஞ்சல் அல்லது பதிவு எண்' : 'Campus Email or Roll No.'}
                </label>
                <input
                  id="email-input"
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-input border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background px-md py-md font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/30 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-xs">
                <div className="flex items-center justify-between">
                  <label htmlFor="pw-input" className="font-label text-label-sm">
                    {isTa ? 'கடவுச்சொல்' : 'Password'}
                  </label>
                  <span className="font-body text-body-sm text-light-muted dark:text-dark-muted">
                    {isTa ? 'டெமோ கணக்கு • உடனடி அணுகல்' : 'Demo account • instant access'}
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="pw-input"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-input border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background px-md py-md pr-12 font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/30 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-light-muted dark:text-dark-muted hover:text-light-on-surface"
                  >
                    <Icon name={showPw ? 'visibility_off' : 'visibility'} />
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-sm font-body text-body-sm text-light-muted dark:text-dark-muted cursor-pointer">
                <input
                  type="checkbox"
                  defaultChecked
                  className="rounded border-light-border accent-light-primary dark:accent-dark-primary"
                />
                <span>
                  {isTa ? 'இந்த சாதனத்தில் உள்நுழைந்திருக்கவும்' : 'Keep me signed in on this device'}
                </span>
              </label>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-sm py-md rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity"
              >
                <span>
                  {isTa
                    ? `${roleDisplayName(selectedRole, true)} டெமோவில் நுழைக`
                    : `Enter ${roleDisplayName(selectedRole, false)} Demo`}
                </span>
                <Icon name="arrow_forward" className="text-title-md" />
              </button>
            </form>

            {/* Social Sign-In Divider Underneath */}
            <div className="flex items-center gap-md text-light-muted dark:text-dark-muted font-label text-label-sm">
              <div className="h-px flex-1 bg-light-border dark:border-dark-border" />
              <span className="whitespace-nowrap">{ti('orContinueWith')}</span>
              <div className="h-px flex-1 bg-light-border dark:bg-dark-border" />
            </div>

            {/* Side-by-Side Google & Facebook Login Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-sm py-md px-base rounded-full bg-white text-[#1F1F1F] border border-light-border hover:bg-light-surface-subtle disabled:opacity-60 transition-colors font-label text-label-md shadow-xs"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span className="truncate">
                  {signingInProvider === 'google' ? ti('signingIn') : ti('signInGoogle')}
                </span>
              </button>

              <button
                type="button"
                disabled={signingIn}
                onClick={handleFacebookSignIn}
                className="w-full inline-flex items-center justify-center gap-sm py-md px-base rounded-full bg-[#1877F2] text-white border border-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 transition-colors font-label text-label-md shadow-xs"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    fill="#FFFFFF"
                    d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
                  />
                </svg>
                <span className="truncate">
                  {signingInProvider === 'facebook' ? ti('signingIn') : ti('signInFacebook')}
                </span>
              </button>
            </div>

            <p className="flex items-center justify-center gap-xs text-center font-body text-body-sm text-light-muted dark:text-dark-muted">
              <Icon name="school" className="text-body-md text-light-primary dark:text-dark-primary shrink-0" />
              <span>
                {isTa
                  ? 'ஒவ்வொரு சிறிய முயற்சியும் உங்கள் சிறந்த கல்வி எதிர்காலத்தை உருவாக்கும்.'
                  : 'Every small step in learning builds a brighter academic future.'}
              </span>
            </p>

            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center gap-sm py-sm rounded-full bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border font-label text-label-sm text-light-muted dark:text-dark-muted opacity-65 cursor-not-allowed"
            >
              <Icon name="verified_user" className="text-title-md" />
              <span>{ti('ssoSoon')}</span>
            </button>
          </section>
        </div>
      </main>
    </div>
  );
}
