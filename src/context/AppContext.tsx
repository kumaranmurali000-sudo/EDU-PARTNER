import React, { createContext, useContext, useEffect, useState } from 'react';
import i18n from '../i18n';
import {
  INITIAL_ADMIN_APPROVALS,
  INITIAL_CHAT_THREADS,
  INITIAL_COURSE_NOTES,
  INITIAL_DIRECT_LINKS,
  INITIAL_REMEMBER_NOTES,
  INITIAL_RESUME,
  INITIAL_STUDY_BLOCKS,
  INITIAL_VERSIONS,
} from '../data/initialData';
import type {
  AdminApproval,
  AppModalState,
  ChatThread,
  CourseNote,
  DirectLink,
  Language,
  MoodCheckIn,
  RememberNote,
  ResumeData,
  ResumeVersion,
  ScreenId,
  StudyBlock,
  UserProfile,
  UserRole,
} from '../types';

const STORAGE_KEY = 'edupredict_ai_v3_state';

interface PersistedState {
  darkMode: boolean;
  language: Language;
  role: UserRole;
  activeScreen: ScreenId;
  studyBlocks: StudyBlock[];
  rememberNotes: RememberNote[];
  courseNotes: CourseNote[];
  directLinks: DirectLink[];
  resume: ResumeData;
  versions: ResumeVersion[];
  chatThreads: ChatThread[];
  activeThreadId: string;
  adminApprovals: AdminApproval[];
  moodCheckIns: MoodCheckIn[];
  uploadedSources: string[];
  mockQuizScore: number | null;
  userProfile: UserProfile;
}

const DEFAULT_USER_PROFILE: UserProfile = {
  fullName: 'Ananya Krishnan',
  email: 'ananya.k@campus.edu.in',
  phone: '+91 98401 23456',
  bio: 'Junior CSE undergraduate focused on backend systems, graph algorithms, and AI-assisted study workflows.',
  avatarUrl: '/src/assets/images/student_avatar.jpg',
  avatarTone: 'lavender',
};

function loadInitialState(): PersistedState {
  const defaults: PersistedState = {
    darkMode: false,
    language: 'en',
    role: 'student',
    activeScreen: 'login',
    studyBlocks: INITIAL_STUDY_BLOCKS,
    rememberNotes: INITIAL_REMEMBER_NOTES,
    courseNotes: INITIAL_COURSE_NOTES,
    directLinks: INITIAL_DIRECT_LINKS,
    resume: INITIAL_RESUME,
    versions: INITIAL_VERSIONS,
    chatThreads: INITIAL_CHAT_THREADS,
    activeThreadId: INITIAL_CHAT_THREADS[0].id,
    adminApprovals: INITIAL_ADMIN_APPROVALS,
    moodCheckIns: [],
    uploadedSources: ['CS301_Unit3_Paths.pdf', 'Mock_Run4_Q7.json'],
    mockQuizScore: null,
    userProfile: DEFAULT_USER_PROFILE,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

interface AppContextValue extends PersistedState {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  modal: AppModalState;
  setModal: (m: AppModalState) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  toggleDarkMode: () => void;
  toggleLanguage: () => void;
  setLanguage: (lang: Language) => void;
  setRole: (role: UserRole, navigate?: boolean) => void;
  navigate: (screen: ScreenId) => void;
  setStudyBlocks: React.Dispatch<React.SetStateAction<StudyBlock[]>>;
  setRememberNotes: React.Dispatch<React.SetStateAction<RememberNote[]>>;
  setCourseNotes: React.Dispatch<React.SetStateAction<CourseNote[]>>;
  setDirectLinks: React.Dispatch<React.SetStateAction<DirectLink[]>>;
  setResume: React.Dispatch<React.SetStateAction<ResumeData>>;
  saveResumeCheckpoint: (headline?: string) => void;
  restoreVersion: (versionId: string) => void;
  setChatThreads: React.Dispatch<React.SetStateAction<ChatThread[]>>;
  setActiveThreadId: (id: string) => void;
  addUploadedSource: (name: string) => void;
  approveAdminItem: (id: string) => void;
  addMoodCheckIn: (checkIn: MoodCheckIn) => void;
  setMockQuizScore: (score: number) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [searchQuery, setSearchQuery] = useState('');
  const [modal, setModal] = useState<AppModalState>({ type: 'none' });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.darkMode]);

  useEffect(() => {
    document.documentElement.lang = state.language;
    if (i18n.language !== state.language) {
      i18n.changeLanguage(state.language).catch(() => {});
    }
  }, [state.language]);

  useEffect(() => {
    const onLanguageSync = (ev: Event) => {
      const lang = (ev as CustomEvent<Language>).detail;
      if (lang === 'en' || lang === 'ta') {
        setState((s) => (s.language === lang ? s : { ...s, language: lang }));
      }
    };
    window.addEventListener('edupredict:language-sync', onLanguageSync);
    return () => window.removeEventListener('edupredict:language-sync', onLanguageSync);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const toggleDarkMode = () =>
    setState((s) => ({ ...s, darkMode: !s.darkMode }));

  const setLanguage = (lang: Language) =>
    setState((s) => ({ ...s, language: lang }));

  const toggleLanguage = () =>
    setState((s) => ({ ...s, language: s.language === 'en' ? 'ta' : 'en' }));

  const setRole = (role: UserRole, shouldNavigate = true) => {
    setState((s) => ({
      ...s,
      role,
      activeScreen: shouldNavigate
        ? role === 'faculty'
          ? 'faculty-dashboard'
          : role === 'admin'
            ? 'admin-dashboard'
            : 'student-dashboard'
        : s.activeScreen,
    }));
  };

  const navigate = (screen: ScreenId) => {
    setState((s) => ({
      ...s,
      activeScreen: screen,
      role:
        screen === 'faculty-dashboard'
          ? 'faculty'
          : screen === 'admin-dashboard' ||
              screen === 'users-roles' ||
              screen === 'departments' ||
              screen === 'mock-analytics'
            ? 'admin'
            : screen === 'about' || screen === 'staff' || screen === 'login'
              ? s.role
              : 'student',
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setStudyBlocks: React.Dispatch<React.SetStateAction<StudyBlock[]>> = (val) =>
    setState((s) => ({
      ...s,
      studyBlocks: typeof val === 'function' ? val(s.studyBlocks) : val,
    }));

  const setRememberNotes: React.Dispatch<React.SetStateAction<RememberNote[]>> = (val) =>
    setState((s) => ({
      ...s,
      rememberNotes: typeof val === 'function' ? val(s.rememberNotes) : val,
    }));

  const setCourseNotes: React.Dispatch<React.SetStateAction<CourseNote[]>> = (val) =>
    setState((s) => ({
      ...s,
      courseNotes: typeof val === 'function' ? val(s.courseNotes) : val,
    }));

  const setDirectLinks: React.Dispatch<React.SetStateAction<DirectLink[]>> = (val) =>
    setState((s) => ({
      ...s,
      directLinks: typeof val === 'function' ? val(s.directLinks) : val,
    }));

  const setResume: React.Dispatch<React.SetStateAction<ResumeData>> = (val) =>
    setState((s) => ({
      ...s,
      resume: typeof val === 'function' ? val(s.resume) : val,
    }));

  const saveResumeCheckpoint = (headline?: string) => {
    setState((s) => {
      const latestVer = s.versions[0]?.version || 'v2.4';
      const match = latestVer.match(/v(\d+)\.(\d+)/);
      const nextVer = match ? `v${match[1]}.${Number(match[2]) + 1}` : `v2.${s.versions.length}`;
      const newEntry: ResumeVersion = {
        id: `v-${Date.now()}`,
        version: nextVer,
        timestamp: 'Just now',
        tag: 'Current',
        headline: headline || `Saved checkpoint for ${s.resume.targetRole}`,
        reviewer: s.resume.fullName,
        readiness: Math.min(96, 88 + (s.resume.skills.length - 3)),
        summaryChanges: [
          {
            type: 'Updated',
            section: 'Career Summary & Details',
            detail: s.resume.summary,
          },
          {
            type: 'Added',
            section: 'Checkpoint Snapshot',
            detail: `Captured ${s.resume.skills.length} skills and project "${s.resume.projectTitle}".`,
          },
        ],
        aiNote: 'Manual checkpoint saved safely. You can compare or restore it anytime in Version History.',
        snapshot: { ...s.resume, skills: [...s.resume.skills] },
      };
      const updatedOld = s.versions.map((v) =>
        v.tag === 'Current' ? { ...v, tag: 'Checkpoint' as const } : v
      );
      return { ...s, versions: [newEntry, ...updatedOld] };
    });
    showToast(
      state.language === 'ta'
        ? 'சுயவிவரப் பதிப்பு வரலாற்றில் சேமிக்கப்பட்டது.'
        : 'Resume checkpoint saved to Version History.'
    );
  };

  const restoreVersion = (versionId: string) => {
    setState((s) => {
      const target = s.versions.find((v) => v.id === versionId);
      if (!target) return s;
      return {
        ...s,
        resume: { ...target.snapshot, skills: [...target.snapshot.skills] },
        versions: s.versions.map((v) => ({
          ...v,
          tag:
            v.id === versionId
              ? 'Current'
              : v.tag === 'Current'
                ? 'Checkpoint'
                : v.tag,
        })),
      };
    });
    showToast(
      state.language === 'ta'
        ? 'தேர்ந்தெடுத்த பதிப்பு சுயவிவர உருவாக்கியில் மீட்டமைக்கப்பட்டது.'
        : 'Selected version restored to Resume Builder.'
    );
  };

  const setChatThreads: React.Dispatch<React.SetStateAction<ChatThread[]>> = (val) =>
    setState((s) => ({
      ...s,
      chatThreads: typeof val === 'function' ? val(s.chatThreads) : val,
    }));

  const setActiveThreadId = (id: string) =>
    setState((s) => ({ ...s, activeThreadId: id }));

  const addUploadedSource = (name: string) =>
    setState((s) => ({
      ...s,
      uploadedSources: s.uploadedSources.includes(name)
        ? s.uploadedSources
        : [name, ...s.uploadedSources],
    }));

  const approveAdminItem = (id: string) =>
    setState((s) => ({
      ...s,
      adminApprovals: s.adminApprovals.map((a) =>
        a.id === id ? { ...a, status: 'active' } : a
      ),
    }));

  const addMoodCheckIn = (checkIn: MoodCheckIn) =>
    setState((s) => ({
      ...s,
      moodCheckIns: [checkIn, ...s.moodCheckIns].slice(0, 14),
    }));

  const setMockQuizScore = (score: number) => {
    setState((s) => ({ ...s, mockQuizScore: score }));
  };

  const updateUserProfile = (patch: Partial<UserProfile>) => {
    setState((s) => {
      const nextProfile: UserProfile = { ...s.userProfile, ...patch };
      return {
        ...s,
        userProfile: nextProfile,
        resume: patch.fullName
          ? { ...s.resume, fullName: patch.fullName }
          : s.resume,
      };
    });
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        searchQuery,
        setSearchQuery,
        modal,
        setModal,
        toast,
        showToast,
        toggleDarkMode,
        toggleLanguage,
        setLanguage,
        setRole,
        navigate,
        setStudyBlocks,
        setRememberNotes,
        setCourseNotes,
        setDirectLinks,
        setResume,
        saveResumeCheckpoint,
        restoreVersion,
        setChatThreads,
        setActiveThreadId,
        addUploadedSource,
        approveAdminItem,
        addMoodCheckIn,
        setMockQuizScore,
        updateUserProfile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
