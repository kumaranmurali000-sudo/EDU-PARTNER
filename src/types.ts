export type UserRole = 'student' | 'faculty' | 'admin';
export type Language = 'en' | 'ta';

export type ScreenId =
  | 'login'
  | 'student-dashboard'
  | 'academic'
  | 'predictions'
  | 'ai-tutor'
  | 'ai-voice'
  | 'mock-tests'
  | 'test-results'
  | 'planner'
  | 'exams'
  | 'notes'
  | 'placement'
  | 'resume'
  | 'version-history'
  | 'wellbeing'
  | 'faculty-dashboard'
  | 'admin-dashboard'
  | 'users-roles'
  | 'departments'
  | 'syllabus-upload'
  | 'mock-analytics'
  | 'staff'
  | 'about';

export type MoodId = 'Calm' | 'Focused' | 'Tired' | 'Overwhelmed';

export interface StudyBlock {
  id: string;
  day: 'thu' | 'fri' | 'sat';
  course: string;
  title: string;
  timeSlot: string;
  subtitle: string;
  icon: string;
  done: boolean;
}

export interface RememberNote {
  id: string;
  text: string;
  meta: string;
  pinned?: boolean;
  checked?: boolean;
}

export interface CourseNote {
  id: string;
  title: string;
  unitMeta: string;
  course: 'CS301' | 'CS304' | 'CS307' | 'MA302';
  format: string;
  saved: boolean;
  content: string;
}

export interface DirectLink {
  id: string;
  title: string;
  meta: string;
  url: string;
}

export interface ResumeData {
  fullName: string;
  targetRole: string;
  emailLine: string;
  summary: string;
  degree: string;
  educationMeta: string;
  projectTitle: string;
  projectDesc: string;
  skills: string[];
}

export interface ResumeVersion {
  id: string;
  version: string;
  timestamp: string;
  tag: 'Current' | 'Auto-save' | 'Checkpoint' | 'Baseline';
  headline: string;
  reviewer: string;
  readiness: number;
  summaryChanges: Array<{
    type: 'Added' | 'Updated';
    section: string;
    detail: string;
  }>;
  aiNote: string;
  snapshot: ResumeData;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  citation?: string;
}

export interface ChatThread {
  id: string;
  title: string;
  subtitle: string;
  messages: ChatMessage[];
}

export interface AdminApproval {
  id: string;
  name: string;
  detail: string;
  department: string;
  status: 'pending' | 'active';
}

export interface StaffMember {
  id: string;
  initials: string;
  name: string;
  roleLine: string;
  department: 'CSE' | 'ECE' | 'IT';
  subject: string;
  availability: 'Available' | 'In Class' | 'Office Hours';
  officeHours: string;
  email: string;
  room: string;
}

export interface MoodCheckIn {
  id: string;
  mood: MoodId;
  reflection: string;
  timestamp: string;
}

export interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  bio: string;
  avatarUrl: string;
  avatarTone: 'lavender' | 'sky' | 'mint' | 'peach' | 'pink';
}

export interface AppModalState {
  type:
    | 'none'
    | 'mock-test'
    | 'lab-upload'
    | 'notifications'
    | 'staff-contact'
    | 'edit-profile';
  staffMember?: StaffMember;
}
