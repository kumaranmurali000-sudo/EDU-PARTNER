import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { UI_TEXT } from '../data/translations';
import { STUDENT_AVATAR_URL } from '../data/initialData';
import { downloadPagePdf } from '../lib/pdfGenerator';
import type { ScreenId } from '../types';

interface NavItem {
  id: ScreenId;
  icon: string;
  labelKey: string;
}

const STUDENT_NAV: NavItem[] = [
  { id: 'student-dashboard', icon: 'dashboard', labelKey: 'navDashboard' },
  { id: 'academic', icon: 'menu_book', labelKey: 'navAcademic' },
  { id: 'predictions', icon: 'trending_up', labelKey: 'navPredictions' },
  { id: 'ai-tutor', icon: 'smart_toy', labelKey: 'navTutor' },
  { id: 'ai-voice', icon: 'mic', labelKey: 'navVoice' },
  { id: 'mock-tests', icon: 'quiz', labelKey: 'navMockTests' },
  { id: 'test-results', icon: 'analytics', labelKey: 'navTestResults' },
  { id: 'planner', icon: 'calendar_month', labelKey: 'navPlanner' },
  { id: 'exams', icon: 'event_upcoming', labelKey: 'navExams' },
  { id: 'notes', icon: 'folder_open', labelKey: 'navNotes' },
  { id: 'placement', icon: 'business_center', labelKey: 'navPlacement' },
  { id: 'resume', icon: 'work', labelKey: 'navCareer' },
  { id: 'wellbeing', icon: 'favorite', labelKey: 'navWellbeing' },
];

const FACULTY_NAV: NavItem[] = [
  { id: 'faculty-dashboard', icon: 'dashboard', labelKey: 'navFaculty' },
  { id: 'syllabus-upload', icon: 'upload_file', labelKey: 'navSyllabus' },
  { id: 'mock-analytics', icon: 'bar_chart', labelKey: 'navMockAnalytics' },
  { id: 'staff', icon: 'groups', labelKey: 'navStaff' },
  { id: 'notes', icon: 'menu_book', labelKey: 'navNotes' },
  { id: 'student-dashboard', icon: 'school', labelKey: 'navDashboard' },
  { id: 'about', icon: 'info', labelKey: 'navAbout' },
];

const ADMIN_NAV: NavItem[] = [
  { id: 'admin-dashboard', icon: 'admin_panel_settings', labelKey: 'navAdmin' },
  { id: 'users-roles', icon: 'manage_accounts', labelKey: 'navUsersRoles' },
  { id: 'departments', icon: 'apartment', labelKey: 'navDepartments' },
  { id: 'syllabus-upload', icon: 'upload_file', labelKey: 'navSyllabus' },
  { id: 'mock-analytics', icon: 'bar_chart', labelKey: 'navMockAnalytics' },
  { id: 'staff', icon: 'badge', labelKey: 'navStaff' },
  { id: 'faculty-dashboard', icon: 'groups', labelKey: 'navFaculty' },
  { id: 'student-dashboard', icon: 'school', labelKey: 'navDashboard' },
  { id: 'about', icon: 'info', labelKey: 'navAbout' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeScreen,
    role,
    darkMode,
    language,
    searchQuery,
    setSearchQuery,
    toggleDarkMode,
    toggleLanguage,
    navigate,
    setModal,
    toast,
    userProfile,
  } = useApp();

  const { firebaseUser, appUser, signOutUser, persistLanguage } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const t = UI_TEXT[language];

  const handleDownloadPagePdf = () => {
    const title =
      activeScreen === 'student-dashboard'
        ? t.navDashboard
        : activeScreen === 'academic'
          ? t.academicTitle
          : activeScreen === 'predictions'
            ? t.navPredictions
            : activeScreen === 'ai-tutor'
              ? t.tutorTitle
              : activeScreen === 'ai-voice'
                ? t.voiceTitle
                : activeScreen === 'mock-tests'
                  ? t.navMockTests
                  : activeScreen === 'test-results'
                    ? t.navTestResults
                    : activeScreen === 'placement'
                      ? t.navPlacement
                      : activeScreen === 'planner'
                        ? t.plannerTitle
                        : activeScreen === 'exams'
                          ? t.examsTitle
                          : activeScreen === 'notes'
                            ? t.notesTitle
                            : activeScreen === 'resume'
                              ? t.resumeTitle
                              : activeScreen === 'version-history'
                                ? t.historyTitle
                                : activeScreen === 'wellbeing'
                                  ? t.wellbeingTitle
                                  : activeScreen === 'faculty-dashboard'
                                    ? t.facultyTitle
                                    : activeScreen === 'admin-dashboard'
                                      ? t.adminTitle
                                      : activeScreen === 'users-roles'
                                        ? t.navUsersRoles
                                        : activeScreen === 'departments'
                                          ? t.navDepartments
                                          : activeScreen === 'syllabus-upload'
                                            ? t.navSyllabus
                                            : activeScreen === 'mock-analytics'
                                              ? t.navMockAnalytics
                                              : activeScreen === 'staff'
                                                ? t.staffTitle
                                                : activeScreen === 'about'
                                                  ? t.aboutTitle
                                                  : 'Edu Partner';

    downloadPagePdf({
      title,
      subtitle: `${t.brandSub} • ${activeScreen}`,
      filename: `EduPartner_${activeScreen}`,
      mainEl: mainRef.current,
    });
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOutUser();
    }
    navigate('login');
  };

  const handleToggleLanguage = () => {
    const nextLang = language === 'en' ? 'ta' : 'en';
    toggleLanguage();
    persistLanguage(nextLang).catch(() => {});
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems =
    role === 'faculty'
      ? FACULTY_NAV
      : role === 'admin'
        ? ADMIN_NAV
        : STUDENT_NAV;

  const isNavActive = (id: ScreenId) => {
    if (id === 'resume' && activeScreen === 'version-history') return true;
    return activeScreen === id;
  };

  const isTa = language === 'ta';

  const portalFooterLabel =
    role === 'faculty'
      ? isTa
        ? 'ஆசிரியர் தளம் • CSE துறை'
        : 'Faculty Portal • CSE Dept'
      : role === 'admin'
        ? isTa
          ? 'நிர்வாகத் தளம் • வளாகம்'
          : 'Admin Portal • Campus'
        : isTa
          ? 'மாணவர் தளம் • பருவம் 6'
          : 'Student Portal • Sem 6';

  const toneBgMap: Record<string, string> = {
    lavender: 'bg-tile-lavender text-on-tile',
    sky: 'bg-tile-sky text-on-tile',
    mint: 'bg-tile-mint text-on-tile',
    peach: 'bg-tile-peach text-on-tile',
    pink: 'bg-tile-pink text-on-tile',
  };

  const displayFullName = appUser?.fullName || userProfile.fullName;
  const displayAvatarUrl = appUser?.avatarUrl || userProfile.avatarUrl;
  const avatarToneClass =
    toneBgMap[userProfile.avatarTone] ||
    'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary';

  const roleLabelMap: Record<string, string> = {
    student: isTa ? 'மாணவர்' : 'Student',
    faculty: isTa ? 'ஆசிரியர்' : 'Faculty',
    admin: isTa ? 'நிர்வாகி' : 'Admin',
  };

  const profileInfo = appUser
    ? {
        name: appUser.fullName,
        sub: `${roleLabelMap[appUser.role] || appUser.role}${appUser.rollNo ? ` • ${appUser.rollNo}` : appUser.departmentCode ? ` • ${appUser.departmentCode}` : ''}`,
        initials: appUser.fullName
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() ?? '')
          .join('') || 'EP',
      }
    : role === 'faculty'
      ? {
          name: displayFullName || 'Dr. Ramesh N.',
          sub: isTa ? 'CSE • ஆசிரியர்' : 'CSE • Faculty',
          initials:
            displayFullName
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() ?? '')
              .join('') || 'RN',
        }
      : role === 'admin'
        ? {
            name: displayFullName || 'Priya V.',
            sub: isTa ? 'வளாக நிர்வாகி' : 'Campus Admin',
            initials:
              displayFullName
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? '')
                .join('') || 'PV',
          }
        : {
            name: displayFullName || 'Ananya K.',
            sub: isTa ? 'பருவம் 6 • 21CSE048' : 'Sem 6 • 21CSE048',
            initials:
              displayFullName
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? '')
                .join('') || 'AK',
          };

  const mobileTabs: Array<{ id: ScreenId; icon: string; label: string }> =
    role === 'faculty'
      ? [
          { id: 'faculty-dashboard', icon: 'dashboard', label: isTa ? 'ஆசிரியர்' : 'Faculty' },
          { id: 'staff', icon: 'groups', label: isTa ? 'பணியாளர்' : 'Staff' },
          { id: 'notes', icon: 'menu_book', label: isTa ? 'குறிப்புகள்' : 'Notes' },
          { id: 'student-dashboard', icon: 'school', label: isTa ? 'மாணவர்' : 'Student' },
        ]
      : role === 'admin'
        ? [
            { id: 'admin-dashboard', icon: 'admin_panel_settings', label: isTa ? 'நிர்வாகம்' : 'Admin' },
            { id: 'faculty-dashboard', icon: 'groups', label: isTa ? 'ஆசிரியர்' : 'Faculty' },
            { id: 'staff', icon: 'badge', label: isTa ? 'பணியாளர்' : 'Staff' },
            { id: 'student-dashboard', icon: 'school', label: isTa ? 'மாணவர்' : 'Student' },
          ]
        : [
            { id: 'student-dashboard', icon: 'dashboard', label: isTa ? 'முகப்பு' : 'Home' },
            { id: 'ai-tutor', icon: 'smart_toy', label: isTa ? 'ஆசிரியர்' : 'Tutor' },
            { id: 'planner', icon: 'calendar_month', label: isTa ? 'திட்டம்' : 'Planner' },
            { id: 'notes', icon: 'folder_open', label: isTa ? 'குறிப்புகள்' : 'Notes' },
          ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background">
      {/* Desktop 260px Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-light-surface dark:bg-dark-surface border-r border-light-border dark:border-dark-border p-lg justify-between gap-base overflow-y-auto">
        <div className="flex flex-col gap-lg">
          {/* Brand Header */}
          <button
            type="button"
            onClick={() =>
              navigate(
                role === 'faculty'
                  ? 'faculty-dashboard'
                  : role === 'admin'
                    ? 'admin-dashboard'
                    : 'student-dashboard'
              )
            }
            className="flex items-center gap-md px-xs text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
          >
            <div className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
              <Icon name="auto_awesome" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap truncate">
                Edu Partner
              </span>
              <span className="font-body text-body-sm text-light-muted dark:text-dark-muted whitespace-nowrap">
                {t.brandSub}
              </span>
            </div>
          </button>

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="flex flex-col gap-xs">
            {navItems.map((item) => {
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-md px-base py-md rounded-full font-label text-label-lg transition-colors duration-150 ease-out text-left leading-snug ${
                    active
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-muted dark:text-dark-muted hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <Icon name={item.icon} className="text-title-md shrink-0" />
                  <span className="break-words">{t[item.labelKey]}</span>
                </button>
              );
            })}
          </nav>

          {/* Secondary Campus Links */}
          <div className="pt-sm border-t border-light-border dark:border-dark-border flex flex-col gap-xs">
            {role === 'student' && (
              <>
                <button
                  type="button"
                  onClick={() => navigate('staff')}
                  aria-current={activeScreen === 'staff' ? 'page' : undefined}
                  className={`flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm whitespace-nowrap transition-colors text-left ${
                    activeScreen === 'staff'
                      ? 'bg-light-surface-subtle dark:bg-dark-surface-subtle text-light-on-surface dark:text-dark-on-surface font-semibold'
                      : 'text-light-muted dark:text-dark-muted hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <Icon name="badge" className="text-title-md shrink-0" />
                  <span>{t.navStaff}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('about')}
                  aria-current={activeScreen === 'about' ? 'page' : undefined}
                  className={`flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm whitespace-nowrap transition-colors text-left ${
                    activeScreen === 'about'
                      ? 'bg-light-surface-subtle dark:bg-dark-surface-subtle text-light-on-surface dark:text-dark-on-surface font-semibold'
                      : 'text-light-muted dark:text-dark-muted hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <Icon name="info" className="text-title-md shrink-0" />
                  <span>{t.navAbout}</span>
                </button>
              </>
            )}
            <div className="pt-xs mt-xs border-t border-light-border dark:border-dark-border flex flex-col gap-xs">
              <span className="px-base pt-xs font-body text-[11px] uppercase tracking-wider text-light-muted dark:text-dark-muted">
                {isTa ? 'தளம் மாற்றம்' : 'Switch Portal'}
              </span>
              {role !== 'student' && (
                <button
                  type="button"
                  onClick={() => navigate('student-dashboard')}
                  className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle whitespace-nowrap transition-colors text-left"
                >
                  <Icon name="school" className="text-title-md shrink-0" />
                  <span>{isTa ? 'மாணவர் தளம்' : 'Student Portal'}</span>
                </button>
              )}
              {role !== 'faculty' && (
                <button
                  type="button"
                  onClick={() => navigate('faculty-dashboard')}
                  className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle whitespace-nowrap transition-colors text-left"
                >
                  <Icon name="groups" className="text-title-md shrink-0" />
                  <span>{isTa ? 'ஆசிரியர் தளம்' : 'Faculty Portal'}</span>
                </button>
              )}
              {role !== 'admin' && (
                <button
                  type="button"
                  onClick={() => navigate('admin-dashboard')}
                  className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle whitespace-nowrap transition-colors text-left"
                >
                  <Icon name="admin_panel_settings" className="text-title-md shrink-0" />
                  <span>{isTa ? 'நிர்வாகத் தளம்' : 'Admin Portal'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-muted dark:text-dark-muted hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle hover:text-light-on-surface dark:hover:text-dark-on-surface whitespace-nowrap transition-colors text-left"
              >
                <Icon name="logout" className="text-title-md shrink-0" />
                <span>{t.navSignOut}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="rounded-card bg-light-surface-subtle dark:bg-dark-surface-subtle p-base flex flex-col gap-xs border border-light-border dark:border-dark-border shrink-0">
          <span className="font-label text-label-sm text-light-on-surface-subtle dark:text-dark-on-surface-subtle">
            {portalFooterLabel}
          </span>
          <p className="font-body text-body-sm text-light-muted dark:text-dark-muted">
            {t.tagline}
          </p>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-light-surface dark:bg-dark-surface h-full p-lg flex flex-col justify-between gap-base overflow-y-auto shadow-xl">
            <div className="flex flex-col gap-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-md">
                  <div className="w-9 h-9 rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
                    <Icon name="auto_awesome" />
                  </div>
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Edu Partner
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-light-muted dark:text-dark-muted hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle"
                >
                  <Icon name="close" />
                </button>
              </div>
              <nav className="flex flex-col gap-xs">
                {navItems.map((item) => {
                  const active = isNavActive(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        navigate(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex items-center gap-md px-base py-md rounded-full font-label text-label-lg text-left ${
                        active
                          ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                          : 'text-light-muted dark:text-dark-muted hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle'
                      }`}
                    >
                      <Icon name={item.icon} className="text-title-md shrink-0" />
                      <span>{t[item.labelKey]}</span>
                    </button>
                  );
                })}
                {role === 'student' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        navigate('staff');
                        setMobileMenuOpen(false);
                      }}
                      className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-muted dark:text-dark-muted hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle text-left"
                    >
                      <Icon name="badge" className="text-title-md shrink-0" />
                      <span>{t.navStaff}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigate('about');
                        setMobileMenuOpen(false);
                      }}
                      className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-muted dark:text-dark-muted hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle text-left"
                    >
                      <Icon name="info" className="text-title-md shrink-0" />
                      <span>{t.navAbout}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setModal({ type: 'edit-profile' });
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle text-left"
                >
                  <Icon name="edit" className="text-title-md shrink-0" />
                  <span>{t.navEditProfile}</span>
                </button>
                <div className="pt-xs mt-xs border-t border-light-border dark:border-dark-border flex flex-col gap-xs">
                  <span className="px-base pt-xs font-body text-[11px] uppercase tracking-wider text-light-muted dark:text-dark-muted">
                    {isTa ? 'தளம் மாற்றம்' : 'Switch Portal'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('student-dashboard');
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle text-left"
                  >
                    <Icon name="school" className="text-title-md shrink-0" />
                    <span>{isTa ? 'மாணவர் தளம்' : 'Student Portal'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('faculty-dashboard');
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle text-left"
                  >
                    <Icon name="groups" className="text-title-md shrink-0" />
                    <span>{isTa ? 'ஆசிரியர் தளம்' : 'Faculty Portal'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('admin-dashboard');
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle text-left"
                  >
                    <Icon name="admin_panel_settings" className="text-title-md shrink-0" />
                    <span>{isTa ? 'நிர்வாகத் தளம்' : 'Admin Portal'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleSignOut();
                    }}
                    className="flex items-center gap-md px-base py-sm rounded-full font-label text-label-sm text-light-muted dark:text-dark-muted hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle text-left"
                  >
                    <Icon name="logout" className="text-title-md shrink-0" />
                    <span>{t.navSignOut}</span>
                  </button>
                </div>
              </nav>
            </div>
            <div className="rounded-card bg-light-surface-subtle dark:bg-dark-surface-subtle p-base border border-light-border dark:border-dark-border">
              <span className="font-label text-label-sm text-light-on-surface-subtle dark:text-dark-on-surface-subtle">
                {portalFooterLabel}
              </span>
              <p className="font-body text-body-sm text-light-muted dark:text-dark-muted mt-xs">
                {t.tagline}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-clip">
        {/* 64px Glass Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-light-surface/85 dark:bg-dark-surface/85 backdrop-blur-md border-b border-light-border dark:border-dark-border px-base lg:px-xl flex items-center justify-between gap-base">
          <div className="flex items-center gap-sm flex-1 max-w-md min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle text-light-on-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border shrink-0"
            >
              <Icon name="menu" />
            </button>
            <div className="relative flex items-center w-full min-w-0">
              <Icon
                name="search"
                className="absolute left-md text-light-muted dark:text-dark-muted pointer-events-none"
              />
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label="Global search"
                className="w-full rounded-input border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface placeholder:text-light-muted dark:placeholder:text-dark-muted pl-10 pr-md py-sm font-body text-body-sm focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/30 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-sm shrink-0">
            {/* Page PDF Export */}
            <button
              type="button"
              onClick={handleDownloadPagePdf}
              title={isTa ? 'இந்தப் பக்கத்தை PDF ஆகப் பதிவிறக்கவும்' : 'Download this page as PDF'}
              aria-label={isTa ? 'PDF பதிவிறக்கு' : 'Download PDF'}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-sm rounded-full bg-light-surface-subtle text-light-primary dark:bg-dark-surface-subtle dark:text-dark-primary border border-light-border dark:border-dark-border font-label text-label-sm whitespace-nowrap hover:bg-light-primary-accent dark:hover:bg-dark-primary-accent transition-colors duration-150 shrink-0"
            >
              <Icon name="picture_as_pdf" className="text-body-md shrink-0" />
              <span className="hidden sm:inline">PDF</span>
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={handleToggleLanguage}
              title={language === 'en' ? 'Switch to Tamil' : 'Switch to English'}
              className="inline-flex items-center gap-xs px-3 py-sm rounded-full bg-light-surface-subtle text-light-on-surface-subtle dark:bg-dark-surface-subtle dark:text-dark-on-surface-subtle border border-light-border dark:border-dark-border font-label text-label-sm whitespace-nowrap hover:bg-light-primary-accent dark:hover:bg-dark-primary-accent transition-colors duration-150"
            >
              <Icon name="translate" className="text-body-md shrink-0" />
              <span>{language === 'en' ? 'EN → தமிழ்' : 'தமிழ் → EN'}</span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle transition-colors duration-150 shrink-0"
            >
              <Icon name={darkMode ? 'light_mode' : 'dark_mode'} className="text-title-md" />
            </button>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => setModal({ type: 'notifications' })}
              aria-label="Open notifications"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface border border-light-border dark:border-dark-border hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle transition-colors duration-150 shrink-0"
            >
              <Icon name="notifications" className="text-title-md" />
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary" />
            </button>

            {/* Profile Dropdown */}
            <div className="relative pl-sm border-l border-light-border dark:border-dark-border">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-sm rounded-full pr-xs hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                {displayAvatarUrl ? (
                  <img
                    src={displayAvatarUrl}
                    alt={profileInfo.name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover border border-light-border dark:border-dark-border shrink-0"
                  />
                ) : (
                  <div
                    className={`w-9 h-9 rounded-full ${avatarToneClass} flex items-center justify-center font-label text-label-sm shrink-0`}
                  >
                    {profileInfo.initials}
                  </div>
                )}
                <div className="hidden md:flex flex-col text-left">
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                    {profileInfo.name}
                  </span>
                  <span className="font-body text-body-sm text-light-muted dark:text-dark-muted whitespace-nowrap">
                    {profileInfo.sub}
                  </span>
                </div>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border shadow-lg p-sm flex flex-col gap-xs z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setModal({ type: 'edit-profile' });
                      setProfileMenuOpen(false);
                    }}
                    className="flex items-center gap-sm px-sm py-sm rounded-sm font-label text-label-sm text-left bg-light-surface-subtle dark:bg-dark-surface-subtle text-light-primary dark:text-dark-primary hover:opacity-90"
                  >
                    <Icon name="edit" className="text-body-md shrink-0" />
                    <span>{t.navEditProfile}</span>
                  </button>
                  <div className="my-xs border-t border-light-border dark:border-dark-border" />
                  <span className="px-sm py-xs font-body text-body-sm text-light-muted dark:text-dark-muted">
                    {language === 'ta' ? 'வளாகத் தளத்தை மாற்றவும்' : 'Switch Campus Portal'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('student-dashboard');
                      setProfileMenuOpen(false);
                    }}
                    className="flex items-center gap-sm px-sm py-sm rounded-sm font-label text-label-sm text-left hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle"
                  >
                    <Icon name="school" className="text-body-md text-light-primary dark:text-dark-primary" />
                    <span>{isTa ? 'மாணவர் தளம்' : 'Student Portal'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('faculty-dashboard');
                      setProfileMenuOpen(false);
                    }}
                    className="flex items-center gap-sm px-sm py-sm rounded-sm font-label text-label-sm text-left hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle"
                  >
                    <Icon name="groups" className="text-body-md text-light-primary dark:text-dark-primary" />
                    <span>{isTa ? 'ஆசிரியர் தளம்' : 'Faculty Portal'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('admin-dashboard');
                      setProfileMenuOpen(false);
                    }}
                    className="flex items-center gap-sm px-sm py-sm rounded-sm font-label text-label-sm text-left hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle"
                  >
                    <Icon name="admin_panel_settings" className="text-body-md text-light-primary dark:text-dark-primary" />
                    <span>{isTa ? 'நிர்வாகத் தளம்' : 'Admin Portal'}</span>
                  </button>
                  <div className="my-xs border-t border-light-border dark:border-dark-border" />
                  <button
                    type="button"
                    onClick={() => {
                      navigate('about');
                      setProfileMenuOpen(false);
                    }}
                    className="flex items-center gap-sm px-sm py-sm rounded-sm font-label text-label-sm text-left hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle"
                  >
                    <Icon name="info" className="text-body-md text-light-muted dark:text-dark-muted" />
                    <span>{t.navAbout}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      handleSignOut();
                    }}
                    className="flex items-center gap-sm px-sm py-sm rounded-sm font-label text-label-sm text-left hover:bg-light-surface-subtle dark:hover:bg-dark-surface-subtle"
                  >
                    <Icon name="logout" className="text-body-md text-light-muted dark:text-dark-muted" />
                    <span>{t.navSignOut}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Screen Content — Full Frame */}
        <main
          ref={mainRef}
          className="flex-1 w-full max-w-none min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-6 flex flex-col gap-6 pb-24 lg:pb-8"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar with Active Circle Indicator */}
      <nav
        aria-label={isTa ? 'மொபைல் வழிசெலுத்தல்' : 'Mobile navigation'}
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-[72px] bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-md border-t border-light-border dark:border-dark-border px-sm flex items-center justify-around shadow-sm"
      >
        {mobileTabs.map((tab) => {
          const active = isNavActive(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-2xl transition-all duration-200 min-w-[64px] ${
                active
                  ? 'text-light-primary dark:text-dark-primary font-semibold'
                  : 'text-light-muted dark:text-dark-muted'
              }`}
            >
              <span
                className={`relative flex items-center justify-center w-9 h-9 rounded-full transition-all duration-200 ${
                  active
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary shadow-sm scale-105'
                    : 'bg-transparent'
                }`}
              >
                <Icon name={tab.icon} className="text-title-md" />
              </span>
              <span className="font-label text-[11px] leading-tight whitespace-nowrap">
                {tab.label}
              </span>
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full transition-all duration-200 ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary scale-100 opacity-100'
                    : 'bg-transparent scale-0 opacity-0'
                }`}
              />
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-6 z-50 rounded-full bg-light-on-background dark:bg-dark-on-background text-light-surface dark:text-dark-background px-lg py-sm font-label text-label-sm shadow-lg flex items-center gap-sm"
        >
          <Icon name="check_circle" className="text-title-md text-dark-success dark:text-light-success" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
