import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Identity & RBAC
export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(), // 'student' | 'faculty' | 'admin'
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  roleId: integer('role_id')
    .references(() => roles.id)
    .notNull(),
  avatarUrl: text('avatar_url'),
  status: text('status').notNull().default('active'), // 'active' | 'pending' | 'suspended'
  preferredLanguage: text('preferred_language').notNull().default('en'), // 'en' | 'ta'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const departments = pgTable('departments', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(), // 'CSE' | 'ECE' | 'IT' | 'MECH'
  name: text('name').notNull(),
  hodName: text('hod_name').notNull(),
  adoptionPct: integer('adoption_pct').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const faculty = pgTable('faculty', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  employeeCode: text('employee_code').notNull().unique(),
  designation: text('designation').notNull(),
  officeHours: text('office_hours').notNull(),
  room: text('room').notNull().default('CSE Block A-204'),
  availability: text('availability').notNull().default('available'), // 'available' | 'in_class' | 'busy'
  teachingLoadHrs: integer('teaching_load_hrs').notNull().default(14),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  rollNo: text('roll_no').notNull().unique(),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  semester: integer('semester').notNull().default(6),
  section: text('section').notNull().default('A'),
  cgpa: doublePrecision('cgpa').notNull().default(8.42),
  previousGpa: doublePrecision('previous_gpa').notNull().default(8.28),
  attendancePct: doublePrecision('attendance_pct').notNull().default(92.4),
  cohortGroup: text('cohort_group').notNull().default('Group A'), // Used only for fairness audits
  advisorFacultyId: integer('advisor_faculty_id').references(() => faculty.id),
  streakDays: integer('streak_days').notNull().default(7),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 2. Academics
export const courses = pgTable('courses', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  credits: integer('credits').notNull().default(4),
  semester: integer('semester').notNull().default(6),
  departmentId: integer('department_id')
    .references(() => departments.id)
    .notNull(),
  facultyId: integer('faculty_id').references(() => faculty.id),
  syllabusPct: integer('syllabus_pct').notNull().default(70),
  isElective: boolean('is_elective').notNull().default(false),
  colorTone: text('color_tone').notNull().default('lavender'), // lavender | mint | peach | sky | pink
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const enrollments = pgTable(
  'enrollments',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id)
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.id)
      .notNull(),
    academicTerm: text('academic_term').notNull().default('2026-EVEN'),
    attendancePct: doublePrecision('attendance_pct').notNull().default(90),
    attendedClasses: integer('attended_classes').notNull().default(27),
    totalClasses: integer('total_classes').notNull().default(30),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('enrollments_student_course_term_idx').on(
      table.studentId,
      table.courseId,
      table.academicTerm,
    ),
  ],
);

export const marks = pgTable('marks', {
  id: serial('id').primaryKey(),
  enrollmentId: integer('enrollment_id')
    .references(() => enrollments.id)
    .notNull()
    .unique(),
  internalScore: doublePrecision('internal_score').notNull().default(40),
  maxInternal: doublePrecision('max_internal').notNull().default(50),
  quizAvg: doublePrecision('quiz_avg').notNull().default(82),
  labScore: doublePrecision('lab_score').notNull().default(18),
  assignmentScore: doublePrecision('assignment_score').notNull().default(9),
  gradeEstimate: text('grade_estimate').notNull().default('A'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. QR Attendance
export const attendanceSessions = pgTable('attendance_sessions', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id)
    .notNull(),
  facultyId: integer('faculty_id')
    .references(() => faculty.id)
    .notNull(),
  tokenHash: text('token_hash').notNull(),
  pinCode: text('pin_code').notNull(),
  room: text('room').notNull().default('LH-204'),
  expiresAt: timestamp('expires_at').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: serial('id').primaryKey(),
    sessionId: integer('session_id')
      .references(() => attendanceSessions.id)
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id)
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.id)
      .notNull(),
    status: text('status').notNull().default('present'), // 'present' | 'late' | 'absent' | 'excused'
    method: text('method').notNull().default('qr'), // 'qr' | 'pin' | 'manual'
    correctedByUserId: integer('corrected_by_user_id').references(() => users.id),
    correctionReason: text('correction_reason'),
    checkedInAt: timestamp('checked_in_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_records_session_student_idx').on(
      table.sessionId,
      table.studentId,
    ),
  ],
);

// 4. Exams & Study Planning
export const exams = pgTable('exams', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id)
    .notNull(),
  examDate: text('exam_date').notNull(), // YYYY-MM-DD
  startTime: text('start_time').notNull(), // HH:MM
  endTime: text('end_time').notNull(),
  hall: text('hall').notNull(),
  seatNo: text('seat_no').notNull(),
  examType: text('exam_type').notNull().default('core'), // 'core' | 'elective' | 'lab'
  syllabusNote: text('syllabus_note').notNull().default('Units 1–5'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reminders = pgTable('reminders', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  examId: integer('exam_id').references(() => exams.id),
  text: text('text').notNull(),
  isDone: boolean('is_done').notNull().default(false),
  dueAt: text('due_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studyBlocks = pgTable('study_blocks', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  courseId: integer('course_id').references(() => courses.id),
  dayKey: text('day_key').notNull(), // 'thu' | 'fri' | 'sat' or YYYY-MM-DD
  startLabel: text('start_label').notNull(), // e.g. '09:00 AM'
  title: text('title').notNull(),
  durationMins: integer('duration_mins').notNull().default(60),
  priority: text('priority').notNull().default('medium'), // 'high' | 'medium' | 'calm'
  isDone: boolean('is_done').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 5. Mock Tests & Results
export const mockTests = pgTable('mock_tests', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id)
    .notNull(),
  title: text('title').notNull(),
  topic: text('topic').notNull(),
  durationMins: integer('duration_mins').notNull().default(15),
  totalMarks: integer('total_marks').notNull().default(30),
  difficulty: text('difficulty').notNull().default('medium'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const questions = pgTable('questions', {
  id: serial('id').primaryKey(),
  mockTestId: integer('mock_test_id')
    .references(() => mockTests.id)
    .notNull(),
  topic: text('topic').notNull(),
  prompt: text('prompt').notNull(),
  optionsJson: jsonb('options_json').$type<string[]>().notNull(),
  correctIndex: integer('correct_index').notNull(),
  explanation: text('explanation').notNull(),
  marks: integer('marks').notNull().default(10),
});

export const testAttempts = pgTable('test_attempts', {
  id: serial('id').primaryKey(),
  mockTestId: integer('mock_test_id')
    .references(() => mockTests.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  score: integer('score').notNull(),
  maxScore: integer('max_score').notNull(),
  accuracyPct: doublePrecision('accuracy_pct').notNull(),
  timeTakenSec: integer('time_taken_sec').notNull(),
  topicBreakdownJson: jsonb('topic_breakdown_json')
    .$type<Array<{ topic: string; correct: number; total: number; pct: number }>>()
    .notNull(),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
});

export const answers = pgTable('answers', {
  id: serial('id').primaryKey(),
  attemptId: integer('attempt_id')
    .references(() => testAttempts.id)
    .notNull(),
  questionId: integer('question_id')
    .references(() => questions.id)
    .notNull(),
  selectedIndex: integer('selected_index').notNull(),
  isCorrect: boolean('is_correct').notNull(),
});

// 6. AI Tutor & Document RAG
export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id)
    .notNull(),
  uploadedByUserId: integer('uploaded_by_user_id')
    .references(() => users.id)
    .notNull(),
  filename: text('filename').notNull(),
  storageKey: text('storage_key').notNull(),
  mimeType: text('mime_type').notNull().default('application/pdf'),
  pageCount: integer('page_count').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const documentChunks = pgTable('document_chunks', {
  id: serial('id').primaryKey(),
  documentId: integer('document_id')
    .references(() => documents.id)
    .notNull(),
  pageNumber: integer('page_number').notNull().default(1),
  chunkIndex: integer('chunk_index').notNull().default(0),
  chunkText: text('chunk_text').notNull(),
  keywords: text('keywords').notNull().default(''),
});

export const chatThreads = pgTable('chat_threads', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  courseId: integer('course_id').references(() => courses.id),
  title: text('title').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  threadId: integer('thread_id')
    .references(() => chatThreads.id)
    .notNull(),
  role: text('role').notNull(), // 'user' | 'assistant'
  content: text('content').notNull(),
  citationsJson: jsonb('citations_json')
    .$type<Array<{ ref: number; document: string; page: number; excerpt: string }>>()
    .default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 7. Notes & Bookmarks
export const notes = pgTable('notes', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id)
    .notNull(),
  uploadedByUserId: integer('uploaded_by_user_id')
    .references(() => users.id)
    .notNull(),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  markdownBody: text('markdown_body').notNull().default(''),
  fileUrl: text('file_url'),
  noteType: text('note_type').notNull().default('notes'), // 'notes' | 'slides' | 'lab' | 'link'
  isDirectLink: boolean('is_direct_link').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookmarks = pgTable(
  'bookmarks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    noteId: integer('note_id')
      .references(() => notes.id)
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('bookmarks_user_note_idx').on(table.userId, table.noteId)],
);

// 8. Placement Hub & Career DNA
export const drives = pgTable('drives', {
  id: serial('id').primaryKey(),
  company: text('company').notNull(),
  roleTitle: text('role_title').notNull(),
  packageLpa: doublePrecision('package_lpa').notNull(),
  minCgpa: doublePrecision('min_cgpa').notNull().default(7.0),
  requiredSkillsJson: jsonb('required_skills_json').$type<string[]>().notNull(),
  location: text('location').notNull().default('Bengaluru / Hybrid'),
  driveDate: text('drive_date').notNull(), // YYYY-MM-DD
  status: text('status').notNull().default('open'), // 'open' | 'upcoming' | 'closed'
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const applications = pgTable(
  'applications',
  {
    id: serial('id').primaryKey(),
    driveId: integer('drive_id')
      .references(() => drives.id)
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id)
      .notNull(),
    matchScore: integer('match_score').notNull().default(80),
    status: text('status').notNull().default('applied'), // 'applied' | 'shortlisted' | 'withdrawn'
    appliedAt: timestamp('applied_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('applications_drive_student_idx').on(table.driveId, table.studentId)],
);

export const resumes = pgTable('resumes', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull()
    .unique(),
  fullName: text('full_name').notNull(),
  headline: text('headline').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  githubUrl: text('github_url').notNull().default(''),
  linkedinUrl: text('linkedin_url').notNull().default(''),
  targetRole: text('target_role').notNull(),
  summary: text('summary').notNull(),
  educationJson: jsonb('education_json')
    .$type<Array<{ degree: string; school: string; period: string; score: string }>>()
    .notNull(),
  skillsJson: jsonb('skills_json').$type<string[]>().notNull(),
  projectsJson: jsonb('projects_json')
    .$type<Array<{ title: string; stack: string; impact: string }>>()
    .notNull(),
  atsScore: integer('ats_score').notNull().default(84),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const resumeVersions = pgTable('resume_versions', {
  id: serial('id').primaryKey(),
  resumeId: integer('resume_id')
    .references(() => resumes.id)
    .notNull(),
  versionNumber: integer('version_number').notNull(),
  label: text('label').notNull(),
  note: text('note').notNull().default(''),
  snapshotJson: jsonb('snapshot_json').$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. Wellbeing (Strictly private to the student; NEVER queried by ML predictions)
export const moodCheckins = pgTable('mood_checkins', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  mood: text('mood').notNull(), // 'calm' | 'focused' | 'tired' | 'stressed' | 'motivated'
  energy: integer('energy').notNull().default(3), // 1..5
  reflection: text('reflection').notNull().default(''),
  studyHoursToday: doublePrecision('study_hours_today').notNull().default(4.0),
  restHoursToday: doublePrecision('rest_hours_today').notNull().default(7.0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Predictions & Audit Logs
export const predictions = pgTable('predictions', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  modelVersion: text('model_version').notNull().default('rf-v1.0-synthetic'),
  predictedGpa: doublePrecision('predicted_gpa').notNull(),
  rangeLow: doublePrecision('range_low').notNull(),
  rangeHigh: doublePrecision('range_high').notNull(),
  confidencePct: integer('confidence_pct').notNull(),
  modelMae: doublePrecision('model_mae').notNull().default(0.18),
  modelR2: doublePrecision('model_r2').notNull().default(0.87),
  factorsJson: jsonb('factors_json')
    .$type<Array<{ name: string; impact: number; direction: 'up' | 'down'; detail: string }>>()
    .notNull(),
  subjectForecastJson: jsonb('subject_forecast_json')
    .$type<Array<{ code: string; title: string; predictedGrade: string; score: number }>>()
    .notNull(),
  isWhatIf: boolean('is_what_if').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUserId: integer('actor_user_id').references(() => users.id),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
