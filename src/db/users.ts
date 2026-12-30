import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  courses,
  departments,
  enrollments,
  faculty,
  marks,
  predictions,
  resumes,
  resumeVersions,
  roles,
  students,
  users,
} from './schema.ts';

export type AppRoleName = 'student' | 'faculty' | 'admin';

export interface HydratedAppUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: AppRoleName;
  status: string;
  preferredLanguage: 'en' | 'ta';
  avatarUrl: string | null;
  studentId: number | null;
  facultyId: number | null;
  rollNo: string | null;
  departmentCode: string | null;
}

const BOOTSTRAP_ADMIN_EMAILS = new Set<string>(['krithishrameshss@gmail.com']);

async function ensureRoleId(roleName: AppRoleName): Promise<number> {
  const existing = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.name, roleName))
    .limit(1);
  if (existing[0]) return existing[0].id;

  const descriptions: Record<AppRoleName, string> = {
    student: 'Learner account with access to personal academic records, tutor, planner, and private wellbeing.',
    faculty: 'Instructor account scoped to assigned courses, attendance QR sessions, and cohort radar.',
    admin: 'Campus administrator account for users, roles, departments, fairness audits, and governance.',
  };

  const inserted = await db
    .insert(roles)
    .values({ name: roleName, description: descriptions[roleName] })
    .onConflictDoNothing({ target: roles.name })
    .returning({ id: roles.id });

  if (inserted[0]) return inserted[0].id;
  const retry = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.name, roleName))
    .limit(1);
  if (!retry[0]) throw new Error('Unable to resolve user role.');
  return retry[0].id;
}

export async function getHydratedUserByUid(uid: string): Promise<HydratedAppUser | null> {
  try {
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullName: users.fullName,
        roleName: roles.name,
        status: users.status,
        preferredLanguage: users.preferredLanguage,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.uid, uid))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const studentRows = await db
      .select({
        id: students.id,
        rollNo: students.rollNo,
        deptCode: departments.code,
      })
      .from(students)
      .innerJoin(departments, eq(students.departmentId, departments.id))
      .where(eq(students.userId, row.id))
      .limit(1);

    const facultyRows = await db
      .select({
        id: faculty.id,
        deptCode: departments.code,
      })
      .from(faculty)
      .innerJoin(departments, eq(faculty.departmentId, departments.id))
      .where(eq(faculty.userId, row.id))
      .limit(1);

    const role = (['student', 'faculty', 'admin'].includes(row.roleName)
      ? row.roleName
      : 'student') as AppRoleName;

    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      fullName: row.fullName,
      role,
      status: row.status,
      preferredLanguage: row.preferredLanguage === 'ta' ? 'ta' : 'en',
      avatarUrl: row.avatarUrl,
      studentId: studentRows[0]?.id ?? null,
      facultyId: facultyRows[0]?.id ?? null,
      rollNo: studentRows[0]?.rollNo ?? null,
      departmentCode: studentRows[0]?.deptCode ?? facultyRows[0]?.deptCode ?? null,
    };
  } catch (error) {
    console.error('Database query failed in getHydratedUserByUid:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertFirebaseUser(params: {
  uid: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
}): Promise<HydratedAppUser> {
  try {
    const cleanEmail = params.email.trim().toLowerCase();
    const isBootstrapAdmin = BOOTSTRAP_ADMIN_EMAILS.has(cleanEmail);
    const defaultRole: AppRoleName = isBootstrapAdmin ? 'admin' : 'student';
    const roleId = await ensureRoleId(defaultRole);

    const existing = await db
      .select({
        id: users.id,
        roleId: users.roleId,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing[0]) {
      const nextName =
        existing[0].fullName?.trim() ||
        params.fullName ||
        cleanEmail.split('@')[0] ||
        'Campus User';
      const nextAvatar = existing[0].avatarUrl || params.avatarUrl || null;

      await db
        .update(users)
        .set({
          email: cleanEmail,
          fullName: nextName,
          avatarUrl: nextAvatar,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, params.uid));
    } else {
      await db
        .insert(users)
        .values({
          uid: params.uid,
          email: cleanEmail,
          fullName: params.fullName || cleanEmail.split('@')[0] || 'Campus User',
          roleId,
          avatarUrl: params.avatarUrl ?? null,
          status: 'active',
          preferredLanguage: 'en',
        })
        .onConflictDoUpdate({
          target: users.email,
          set: {
            uid: params.uid,
            fullName: params.fullName || cleanEmail.split('@')[0] || 'Campus User',
            avatarUrl: params.avatarUrl ?? null,
            updatedAt: new Date(),
          },
        });
    }

    const hydrated = await getHydratedUserByUid(params.uid);
    if (!hydrated) {
      throw new Error('Unable to load user profile after sign-in.');
    }

    // Ensure a student profile exists so new sign-ins can explore the academic dashboard smoothly
    if (!hydrated.studentId && hydrated.role === 'student') {
      const deptRows = await db.select({ id: departments.id }).from(departments).limit(1);
      if (deptRows[0]) {
        const rollNo = `26CSE${String(100 + hydrated.id).padStart(3, '0')}`;
        const [newStudent] = await db
          .insert(students)
          .values({
            userId: hydrated.id,
            rollNo,
            departmentId: deptRows[0].id,
            semester: 6,
            section: 'A',
            cgpa: 8.42,
            previousGpa: 8.28,
            attendancePct: 91.5,
            cohortGroup: hydrated.id % 2 === 0 ? 'Group A' : 'Group B',
            streakDays: 3,
          })
          .onConflictDoNothing({ target: students.userId })
          .returning({ id: students.id });

        if (newStudent) {
          const semCourses = await db
            .select({ id: courses.id })
            .from(courses)
            .where(eq(courses.semester, 6))
            .limit(5);

          for (const course of semCourses) {
            const [enr] = await db
              .insert(enrollments)
              .values({
                studentId: newStudent.id,
                courseId: course.id,
                academicTerm: '2026-EVEN',
                attendancePct: 90,
                attendedClasses: 27,
                totalClasses: 30,
              })
              .onConflictDoNothing()
              .returning({ id: enrollments.id });

            if (enr) {
              await db
                .insert(marks)
                .values({
                  enrollmentId: enr.id,
                  internalScore: 41,
                  maxInternal: 50,
                  quizAvg: 84,
                  labScore: 18,
                  assignmentScore: 9,
                  gradeEstimate: 'A',
                })
                .onConflictDoNothing();
            }
          }

          await db
            .insert(predictions)
            .values({
              studentId: newStudent.id,
              modelVersion: 'rf-v1.0-synthetic',
              predictedGpa: 8.62,
              rangeLow: 8.42,
              rangeHigh: 8.82,
              confidencePct: 84,
              modelMae: 0.18,
              modelR2: 0.87,
              factorsJson: [
                { name: 'Attendance consistency', impact: 0.24, direction: 'up', detail: '91.5% across active courses' },
                { name: 'Internal assessments', impact: 0.19, direction: 'up', detail: '41/50 average internal mark' },
                { name: 'Quiz practice', impact: 0.11, direction: 'up', detail: 'Consistent pacing ahead of exams' },
              ],
              subjectForecastJson: [],
              isWhatIf: false,
            })
            .onConflictDoNothing();

          const [newResume] = await db
            .insert(resumes)
            .values({
              studentId: newStudent.id,
              fullName: hydrated.fullName,
              headline: 'B.Tech CSE Undergraduate · Semester 6',
              email: hydrated.email,
              phone: '+91 98400 00000',
              targetRole: 'Software Engineering Intern',
              summary:
                'Computer Science undergraduate building reliable full-stack applications and sharpening problem-solving across data structures, systems, and networks.',
              educationJson: [
                {
                  degree: 'B.Tech Computer Science & Engineering',
                  school: 'EduPredict Partner Campus',
                  period: '2023 – 2027',
                  score: 'CGPA 8.42 / 10',
                },
              ],
              skillsJson: ['TypeScript', 'React', 'Python', 'PostgreSQL', 'Data Structures'],
              projectsJson: [
                {
                  title: 'Smart Study Planner',
                  stack: 'React · PostgreSQL · Express',
                  impact: 'Organized daily revision blocks with streak tracking and exam reminders.',
                },
              ],
              atsScore: 82,
            })
            .onConflictDoNothing({ target: resumes.studentId })
            .returning({ id: resumes.id });

          if (newResume) {
            await db.insert(resumeVersions).values({
              resumeId: newResume.id,
              versionNumber: 1,
              label: 'Initial Profile Draft',
              note: 'Auto-created on first sign-in',
              snapshotJson: { fullName: hydrated.fullName, targetRole: 'Software Engineering Intern' },
            });
          }
        }
      }
      return (await getHydratedUserByUid(params.uid)) ?? hydrated;
    }

    return hydrated;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateUserLanguage(userId: number, language: 'en' | 'ta') {
  try {
    await db
      .update(users)
      .set({ preferredLanguage: language, updatedAt: new Date() })
      .where(eq(users.id, userId));
  } catch (error) {
    console.error('Database updateUserLanguage failed:', error);
    throw new Error('Unable to update language preference.', { cause: error });
  }
}

export async function getDemoAppUser(): Promise<HydratedAppUser> {
  const adminRows = await db
    .select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      fullName: users.fullName,
      preferredLanguage: users.preferredLanguage,
      avatarUrl: users.avatarUrl,
      status: users.status,
    })
    .from(users)
    .where(eq(users.email, 'admin.office@edupredict.edu'))
    .limit(1);

  const fallbackUser = adminRows[0]
    ? adminRows[0]
    : (
        await db
          .select({
            id: users.id,
            uid: users.uid,
            email: users.email,
            fullName: users.fullName,
            preferredLanguage: users.preferredLanguage,
            avatarUrl: users.avatarUrl,
            status: users.status,
          })
          .from(users)
          .limit(1)
      )[0];

  const primaryStudent =
    (
      await db
        .select({
          id: students.id,
          rollNo: students.rollNo,
          deptCode: departments.code,
        })
        .from(students)
        .innerJoin(departments, eq(students.departmentId, departments.id))
        .where(eq(students.rollNo, '21CSE048'))
        .limit(1)
    )[0] ??
    (
      await db
        .select({
          id: students.id,
          rollNo: students.rollNo,
          deptCode: departments.code,
        })
        .from(students)
        .innerJoin(departments, eq(students.departmentId, departments.id))
        .limit(1)
    )[0];

  const primaryFaculty = (
    await db
      .select({
        id: faculty.id,
        deptCode: departments.code,
      })
      .from(faculty)
      .innerJoin(departments, eq(faculty.departmentId, departments.id))
      .limit(1)
  )[0];

  if (!fallbackUser) {
    return {
      id: 1,
      uid: 'demo-all-access',
      email: 'demo@edupartner.edu',
      fullName: 'Ananya Krishnan',
      role: 'admin',
      status: 'active',
      preferredLanguage: 'en',
      avatarUrl: null,
      studentId: primaryStudent?.id ?? null,
      facultyId: primaryFaculty?.id ?? null,
      rollNo: primaryStudent?.rollNo ?? '21CSE048',
      departmentCode: primaryStudent?.deptCode ?? 'CSE',
    };
  }

  return {
    id: fallbackUser.id,
    uid: fallbackUser.uid,
    email: fallbackUser.email,
    fullName: fallbackUser.fullName,
    role: 'admin',
    status: fallbackUser.status || 'active',
    preferredLanguage: fallbackUser.preferredLanguage === 'ta' ? 'ta' : 'en',
    avatarUrl: fallbackUser.avatarUrl,
    studentId: primaryStudent?.id ?? null,
    facultyId: primaryFaculty?.id ?? null,
    rollNo: primaryStudent?.rollNo ?? '21CSE048',
    departmentCode: primaryStudent?.deptCode ?? primaryFaculty?.deptCode ?? 'CSE',
  };
}
