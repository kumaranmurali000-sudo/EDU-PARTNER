import 'dotenv/config';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  answers,
  applications,
  attendanceRecords,
  attendanceSessions,
  auditLogs,
  bookmarks,
  chatMessages,
  chatThreads,
  courses,
  departments,
  documentChunks,
  documents,
  drives,
  enrollments,
  exams,
  faculty,
  marks,
  mockTests,
  moodCheckins,
  notes,
  predictions,
  questions,
  reminders,
  resumes,
  resumeVersions,
  roles,
  students,
  studyBlocks,
  testAttempts,
  users,
} from './schema.ts';

async function seed() {
  console.log('Seeding EduPredict AI 3.0 PostgreSQL database...');

  // 1. Roles
  const roleSeeds = [
    { name: 'student', description: 'Learner role scoped to own academic, tutor, planner, and wellbeing data.' },
    { name: 'faculty', description: 'Instructor role scoped to assigned courses, attendance sessions, and cohort radar.' },
    { name: 'admin', description: 'Campus administrator role for users, roles, departments, and fairness audits.' },
  ];
  for (const r of roleSeeds) {
    await db.insert(roles).values(r).onConflictDoNothing({ target: roles.name });
  }
  const allRoles = await db.select().from(roles);
  const roleMap = new Map(allRoles.map((r) => [r.name, r.id]));

  // 2. Departments
  const deptSeeds = [
    { code: 'CSE', name: 'Computer Science & Engineering', hodName: 'Dr. Ramesh Nair', adoptionPct: 92 },
    { code: 'ECE', name: 'Electronics & Communication', hodName: 'Dr. Meera Devi', adoptionPct: 81 },
    { code: 'IT', name: 'Information Technology', hodName: 'Prof. Arun Prasad', adoptionPct: 86 },
    { code: 'MECH', name: 'Mechanical Engineering', hodName: 'Dr. Senthil Kumar', adoptionPct: 68 },
  ];
  for (const d of deptSeeds) {
    await db.insert(departments).values(d).onConflictDoNothing({ target: departments.code });
  }
  const allDepts = await db.select().from(departments);
  const deptMap = new Map(allDepts.map((d) => [d.code, d.id]));

  // 3. Seed Users
  const userSeeds = [
    {
      uid: 'demo-student-ananya',
      email: 'ananya.krishnan@edupredict.edu',
      fullName: 'Ananya Krishnan',
      roleId: roleMap.get('student')!,
      avatarUrl: '/src/assets/images/student_avatar.jpg',
      status: 'active',
    },
    {
      uid: 'demo-student-vikram',
      email: 'vikram.s@edupredict.edu',
      fullName: 'Vikram Sundaram',
      roleId: roleMap.get('student')!,
      status: 'active',
    },
    {
      uid: 'demo-student-divya',
      email: 'divya.nair@edupredict.edu',
      fullName: 'Divya Nair',
      roleId: roleMap.get('student')!,
      status: 'active',
    },
    {
      uid: 'demo-student-karthik',
      email: 'karthik.r@edupredict.edu',
      fullName: 'Karthik Raj',
      roleId: roleMap.get('student')!,
      status: 'pending',
    },
    {
      uid: 'demo-faculty-ramesh',
      email: 'ramesh.nair@edupredict.edu',
      fullName: 'Dr. Ramesh Nair',
      roleId: roleMap.get('faculty')!,
      status: 'active',
    },
    {
      uid: 'demo-faculty-arun',
      email: 'arun.prasad@edupredict.edu',
      fullName: 'Arun Prasad',
      roleId: roleMap.get('faculty')!,
      status: 'active',
    },
    {
      uid: 'demo-faculty-meera',
      email: 'meera.devi@edupredict.edu',
      fullName: 'Dr. Meera Devi',
      roleId: roleMap.get('faculty')!,
      status: 'active',
    },
    {
      uid: 'demo-faculty-kavitha',
      email: 'kavitha.m@edupredict.edu',
      fullName: 'Prof. Kavitha M.',
      roleId: roleMap.get('faculty')!,
      status: 'active',
    },
    {
      uid: 'demo-admin-priya',
      email: 'admin.office@edupredict.edu',
      fullName: 'Dr. Priya Venkat',
      roleId: roleMap.get('admin')!,
      status: 'active',
    },
  ];
  for (const u of userSeeds) {
    await db.insert(users).values(u).onConflictDoNothing({ target: users.email });
  }
  const allUsers = await db.select().from(users);
  const userByEmail = new Map(allUsers.map((u) => [u.email, u.id]));

  // 4. Faculty profiles
  const facultySeeds = [
    {
      userId: userByEmail.get('ramesh.nair@edupredict.edu')!,
      departmentId: deptMap.get('CSE')!,
      employeeCode: 'FAC-CSE-01',
      designation: 'Professor & HOD',
      officeHours: 'Mon, Wed · 2:00 – 4:00 PM',
      room: 'CSE Block A-204',
      availability: 'available',
      teachingLoadHrs: 14,
    },
    {
      userId: userByEmail.get('arun.prasad@edupredict.edu')!,
      departmentId: deptMap.get('IT')!,
      employeeCode: 'FAC-IT-04',
      designation: 'Associate Professor',
      officeHours: 'Tue, Thu · 11:00 AM – 1:00 PM',
      room: 'IT Block B-112',
      availability: 'in_class',
      teachingLoadHrs: 16,
    },
    {
      userId: userByEmail.get('meera.devi@edupredict.edu')!,
      departmentId: deptMap.get('ECE')!,
      employeeCode: 'FAC-ECE-02',
      designation: 'Professor',
      officeHours: 'Wed, Fri · 3:00 – 5:00 PM',
      room: 'ECE Wing C-301',
      availability: 'available',
      teachingLoadHrs: 15,
    },
    {
      userId: userByEmail.get('kavitha.m@edupredict.edu')!,
      departmentId: deptMap.get('CSE')!,
      employeeCode: 'FAC-CSE-09',
      designation: 'Assistant Professor',
      officeHours: 'Tue, Fri · 10:00 AM – 12:00 PM',
      room: 'Math Annexe M-105',
      availability: 'busy',
      teachingLoadHrs: 12,
    },
  ];
  for (const f of facultySeeds) {
    await db.insert(faculty).values(f).onConflictDoNothing({ target: faculty.employeeCode });
  }
  const allFaculty = await db.select().from(faculty);
  const facultyByCode = new Map(allFaculty.map((f) => [f.employeeCode, f.id]));

  // 5. Students
  const studentSeeds = [
    {
      userId: userByEmail.get('ananya.krishnan@edupredict.edu')!,
      rollNo: '21CSE048',
      departmentId: deptMap.get('CSE')!,
      semester: 6,
      section: 'A',
      cgpa: 8.64,
      previousGpa: 8.51,
      attendancePct: 92.4,
      cohortGroup: 'Group A',
      advisorFacultyId: facultyByCode.get('FAC-CSE-01')!,
      streakDays: 12,
    },
    {
      userId: userByEmail.get('vikram.s@edupredict.edu')!,
      rollNo: '21CSE052',
      departmentId: deptMap.get('CSE')!,
      semester: 6,
      section: 'A',
      cgpa: 7.42,
      previousGpa: 7.55,
      attendancePct: 76.0,
      cohortGroup: 'Group B',
      advisorFacultyId: facultyByCode.get('FAC-CSE-01')!,
      streakDays: 4,
    },
    {
      userId: userByEmail.get('divya.nair@edupredict.edu')!,
      rollNo: '21CSE019',
      departmentId: deptMap.get('CSE')!,
      semester: 6,
      section: 'A',
      cgpa: 9.08,
      previousGpa: 8.95,
      attendancePct: 96.5,
      cohortGroup: 'Group A',
      advisorFacultyId: facultyByCode.get('FAC-CSE-09')!,
      streakDays: 21,
    },
    {
      userId: userByEmail.get('karthik.r@edupredict.edu')!,
      rollNo: '21IT033',
      departmentId: deptMap.get('IT')!,
      semester: 6,
      section: 'B',
      cgpa: 7.95,
      previousGpa: 7.80,
      attendancePct: 81.2,
      cohortGroup: 'Group B',
      advisorFacultyId: facultyByCode.get('FAC-IT-04')!,
      streakDays: 5,
    },
  ];
  for (const s of studentSeeds) {
    await db.insert(students).values(s).onConflictDoNothing({ target: students.rollNo });
  }
  const allStudents = await db.select().from(students);
  const studentByRoll = new Map(allStudents.map((s) => [s.rollNo, s.id]));
  const ananyaId = studentByRoll.get('21CSE048')!;
  const vikramId = studentByRoll.get('21CSE052')!;
  const divyaId = studentByRoll.get('21CSE019')!;

  // 6. Courses
  const courseSeeds = [
    {
      code: 'CS301',
      title: 'Data Structures & Algorithms',
      credits: 4,
      semester: 6,
      departmentId: deptMap.get('CSE')!,
      facultyId: facultyByCode.get('FAC-CSE-01')!,
      syllabusPct: 82,
      isElective: false,
      colorTone: 'lavender',
    },
    {
      code: 'CS304',
      title: 'Operating Systems',
      credits: 4,
      semester: 6,
      departmentId: deptMap.get('CSE')!,
      facultyId: facultyByCode.get('FAC-IT-04')!,
      syllabusPct: 74,
      isElective: false,
      colorTone: 'mint',
    },
    {
      code: 'CS307',
      title: 'Computer Networks',
      credits: 3,
      semester: 6,
      departmentId: deptMap.get('ECE')!,
      facultyId: facultyByCode.get('FAC-ECE-02')!,
      syllabusPct: 68,
      isElective: false,
      colorTone: 'sky',
    },
    {
      code: 'MA302',
      title: 'Linear Algebra & Discrete Math',
      credits: 3,
      semester: 6,
      departmentId: deptMap.get('CSE')!,
      facultyId: facultyByCode.get('FAC-CSE-09')!,
      syllabusPct: 90,
      isElective: false,
      colorTone: 'peach',
    },
    {
      code: 'CS312',
      title: 'Cloud Computing Foundations',
      credits: 3,
      semester: 6,
      departmentId: deptMap.get('IT')!,
      facultyId: facultyByCode.get('FAC-IT-04')!,
      syllabusPct: 78,
      isElective: true,
      colorTone: 'pink',
    },
  ];
  for (const c of courseSeeds) {
    await db.insert(courses).values(c).onConflictDoNothing({ target: courses.code });
  }
  const allCourses = await db.select().from(courses);
  const courseByCode = new Map(allCourses.map((c) => [c.code, c.id]));

  // 7. Enrollments & Marks
  const ananyaMarks: Array<{
    code: string;
    attPct: number;
    attended: number;
    total: number;
    internal: number;
    quiz: number;
    lab: number;
    grade: string;
  }> = [
    { code: 'CS301', attPct: 94, attended: 31, total: 33, internal: 45, quiz: 91, lab: 19, grade: 'O' },
    { code: 'CS304', attPct: 91, attended: 29, total: 32, internal: 40, quiz: 84, lab: 17, grade: 'A+' },
    { code: 'CS307', attPct: 88, attended: 23, total: 26, internal: 38, quiz: 79, lab: 16, grade: 'A' },
    { code: 'MA302', attPct: 96, attended: 26, total: 27, internal: 47, quiz: 94, lab: 20, grade: 'O' },
    { code: 'CS312', attPct: 92, attended: 24, total: 26, internal: 42, quiz: 88, lab: 18, grade: 'A+' },
  ];
  for (const sId of [ananyaId, vikramId, divyaId]) {
    for (const row of ananyaMarks) {
      const courseId = courseByCode.get(row.code)!;
      const offset = sId === vikramId ? -8 : sId === divyaId ? 3 : 0;
      await db
        .insert(enrollments)
        .values({
          studentId: sId,
          courseId,
          academicTerm: '2026-EVEN',
          attendancePct: Math.min(99, Math.max(66, row.attPct + offset)),
          attendedClasses: Math.max(18, row.attended + Math.round(offset / 3)),
          totalClasses: row.total,
        })
        .onConflictDoNothing();

      const allEnr = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.studentId, sId));
      const match = allEnr.find((e) => e.courseId === courseId);
      if (match) {
        await db
          .insert(marks)
          .values({
            enrollmentId: match.id,
            internalScore: Math.min(50, Math.max(26, row.internal + Math.round(offset * 0.7))),
            maxInternal: 50,
            quizAvg: Math.min(100, Math.max(58, row.quiz + offset)),
            labScore: Math.min(20, Math.max(12, row.lab + Math.round(offset * 0.2))),
            assignmentScore: 9,
            gradeEstimate: sId === vikramId ? 'B+' : row.grade,
          })
          .onConflictDoNothing();
      }
    }
  }

  // 8. Attendance session + records
  const existingSessions = await db.select().from(attendanceSessions).limit(1);
  if (existingSessions.length === 0) {
    const tokenHash = crypto.createHash('sha256').update('seed-session-cs301').digest('hex');
    const [sess] = await db
      .insert(attendanceSessions)
      .values({
        courseId: courseByCode.get('CS301')!,
        facultyId: facultyByCode.get('FAC-CSE-01')!,
        tokenHash,
        pinCode: '482910',
        room: 'LH-204',
        expiresAt: new Date(Date.now() + 1000 * 60 * 30),
        active: true,
      })
      .returning();

    if (sess) {
      await db
        .insert(attendanceRecords)
        .values([
          { sessionId: sess.id, studentId: ananyaId, courseId: courseByCode.get('CS301')!, status: 'present', method: 'qr' },
          { sessionId: sess.id, studentId: divyaId, courseId: courseByCode.get('CS301')!, status: 'present', method: 'pin' },
        ])
        .onConflictDoNothing();
    }
  }

  // 9. Exams & Reminders
  const existingExams = await db.select().from(exams).limit(1);
  if (existingExams.length === 0) {
    const insertedExams = await db
      .insert(exams)
      .values([
        { courseId: courseByCode.get('CS301')!, examDate: '2027-01-08', startTime: '09:30', endTime: '12:30', hall: 'Hall B-204', seatNo: 'A-18', examType: 'core', syllabusNote: 'Units 1–5: Graphs, DP & Trees' },
        { courseId: courseByCode.get('CS304')!, examDate: '2027-01-11', startTime: '09:30', endTime: '12:30', hall: 'Hall A-102', seatNo: 'B-09', examType: 'core', syllabusNote: 'Units 1–4: Scheduling & Deadlocks' },
        { courseId: courseByCode.get('CS307')!, examDate: '2027-01-14', startTime: '14:00', endTime: '17:00', hall: 'Hall C-301', seatNo: 'C-22', examType: 'core', syllabusNote: 'CIDR, TCP Congestion & Routing' },
        { courseId: courseByCode.get('MA302')!, examDate: '2027-01-17', startTime: '09:30', endTime: '12:30', hall: 'Hall A-201', seatNo: 'D-04', examType: 'core', syllabusNote: 'Eigenvalues & Diagonalization' },
        { courseId: courseByCode.get('CS312')!, examDate: '2027-01-20', startTime: '14:00', endTime: '17:00', hall: 'Lab-03', seatNo: 'L-14', examType: 'elective', syllabusNote: 'Containers, IAM & Serverless' },
      ])
      .returning();

    await db.insert(reminders).values([
      { studentId: ananyaId, examId: insertedExams[0]?.id ?? null, text: 'Bring printed Hall Ticket & ID card for CS301', isDone: false, dueAt: '2027-01-07' },
      { studentId: ananyaId, examId: insertedExams[1]?.id ?? null, text: 'Revise Banker’s Algorithm matrix example', isDone: true, dueAt: '2027-01-10' },
      { studentId: ananyaId, examId: insertedExams[2]?.id ?? null, text: 'Practice 5 CIDR subnetting drills before Friday', isDone: false, dueAt: '2027-01-13' },
    ]);
  }

  // 10. Study Blocks
  const existingBlocks = await db.select().from(studyBlocks).limit(1);
  if (existingBlocks.length === 0) {
    await db.insert(studyBlocks).values([
      { studentId: ananyaId, courseId: courseByCode.get('CS301')!, dayKey: 'thu', startLabel: '09:00 AM', title: 'Dijkstra vs Bellman-Ford walkthrough', durationMins: 60, priority: 'high', isDone: true },
      { studentId: ananyaId, courseId: courseByCode.get('CS304')!, dayKey: 'thu', startLabel: '11:30 AM', title: 'Deadlock avoidance & Banker’s Algorithm', durationMins: 45, priority: 'medium', isDone: false },
      { studentId: ananyaId, courseId: courseByCode.get('CS307')!, dayKey: 'fri', startLabel: '04:00 PM', title: 'CIDR Subnetting timed practice', durationMins: 50, priority: 'high', isDone: false },
      { studentId: ananyaId, courseId: courseByCode.get('MA302')!, dayKey: 'sat', startLabel: '10:00 AM', title: 'Eigenvalues quick summary cards', durationMins: 40, priority: 'calm', isDone: false },
    ]);
  }

  // 11. Mock Tests, Questions, Attempts, Answers
  const existingTests = await db.select().from(mockTests).limit(1);
  if (existingTests.length === 0) {
    const [dsaTest] = await db
      .insert(mockTests)
      .values({
        courseId: courseByCode.get('CS301')!,
        title: 'Graph Shortest Paths Sprint',
        topic: 'Shortest Paths',
        durationMins: 12,
        totalMarks: 30,
        difficulty: 'medium',
      })
      .returning();

    const [osTest] = await db
      .insert(mockTests)
      .values({
        courseId: courseByCode.get('CS304')!,
        title: 'Deadlocks & CPU Scheduling Check',
        topic: 'Operating Systems',
        durationMins: 15,
        totalMarks: 30,
        difficulty: 'medium',
      })
      .returning();

    if (dsaTest) {
      const qs = await db
        .insert(questions)
        .values([
          {
            mockTestId: dsaTest.id,
            topic: 'Dijkstra',
            prompt: 'Why can Dijkstra’s algorithm produce an incorrect shortest path with negative edge weights?',
            optionsJson: [
              'It uses a stack instead of a queue',
              'Once a node is popped and locked in, a later negative edge can lower its cost',
              'It ignores directed edges',
              'It only runs on complete graphs',
            ],
            correctIndex: 1,
            explanation: 'Dijkstra assumes non-negative weights so the closest unvisited node is permanently optimal.',
            marks: 10,
          },
          {
            mockTestId: dsaTest.id,
            topic: 'Bellman-Ford',
            prompt: 'How many full edge-relaxation passes does Bellman-Ford perform for V vertices before checking for negative cycles?',
            optionsJson: ['V / 2', 'V - 1', 'V + 1', 'log V'],
            correctIndex: 1,
            explanation: 'The longest simple path has at most V - 1 edges, so V - 1 passes guarantee convergence without negative cycles.',
            marks: 10,
          },
          {
            mockTestId: dsaTest.id,
            topic: 'Complexity',
            prompt: 'What is the time complexity of Bellman-Ford on a graph with V vertices and E edges?',
            optionsJson: ['O(V + E)', 'O(E log V)', 'O(V · E)', 'O(V²)'],
            correctIndex: 2,
            explanation: 'Relaxing all E edges across V - 1 iterations takes O(V · E) time.',
            marks: 10,
          },
        ])
        .returning();

      const [attempt] = await db
        .insert(testAttempts)
        .values({
          mockTestId: dsaTest.id,
          studentId: ananyaId,
          score: 20,
          maxScore: 30,
          accuracyPct: 66.7,
          timeTakenSec: 268,
          topicBreakdownJson: [
            { topic: 'Dijkstra', correct: 1, total: 1, pct: 100 },
            { topic: 'Bellman-Ford', correct: 1, total: 1, pct: 100 },
            { topic: 'Complexity', correct: 0, total: 1, pct: 0 },
          ],
        })
        .returning();

      if (attempt && qs.length === 3) {
        await db.insert(answers).values([
          { attemptId: attempt.id, questionId: qs[0].id, selectedIndex: 1, isCorrect: true },
          { attemptId: attempt.id, questionId: qs[1].id, selectedIndex: 1, isCorrect: true },
          { attemptId: attempt.id, questionId: qs[2].id, selectedIndex: 1, isCorrect: false },
        ]);
      }
    }

    if (osTest) {
      await db.insert(questions).values([
        {
          mockTestId: osTest.id,
          topic: 'Deadlock',
          prompt: 'Which Coffman condition does strict resource ordering break?',
          optionsJson: ['Mutual exclusion', 'Hold and wait', 'No preemption', 'Circular wait'],
          correctIndex: 3,
          explanation: 'Requesting resources in ascending numeric order makes a cycle impossible.',
          marks: 10,
        },
        {
          mockTestId: osTest.id,
          topic: 'Banker’s Algorithm',
          prompt: 'A system is in a safe state when:',
          optionsJson: [
            'All CPUs are idle',
            'There exists a safe execution sequence satisfying all processes',
            'Zero resources are allocated',
            'Round robin quantum is 1 ms',
          ],
          correctIndex: 1,
          explanation: 'A safe sequence ensures every process can finish without deadlock.',
          marks: 10,
        },
        {
          mockTestId: osTest.id,
          topic: 'Scheduling',
          prompt: 'Which scheduling algorithm minimizes average waiting time for known burst lengths?',
          optionsJson: ['FCFS', 'Shortest Job First (SJF)', 'Round Robin', 'Random'],
          correctIndex: 1,
          explanation: 'SJF is provably optimal for average waiting time when burst times are known.',
          marks: 10,
        },
      ]);
    }
  }

  // 12. Documents & Chunks for AI Tutor RAG
  const existingDocs = await db.select().from(documents).limit(1);
  if (existingDocs.length === 0) {
    const [doc] = await db
      .insert(documents)
      .values({
        courseId: courseByCode.get('CS301')!,
        uploadedByUserId: userByEmail.get('ramesh.nair@edupredict.edu')!,
        filename: 'CS301_Unit3_Shortest_Paths.pdf',
        storageKey: 'seeded/cs301_unit3_shortest_paths.pdf',
        mimeType: 'application/pdf',
        pageCount: 24,
      })
      .returning();

    if (doc) {
      await db.insert(documentChunks).values([
        {
          documentId: doc.id,
          pageNumber: 14,
          chunkIndex: 0,
          chunkText:
            'Dijkstra greedy lock-in: Dijkstra selects the unvisited vertex with the smallest tentative distance and finalizes it permanently. Because negative edges can later decrease a finalized vertex distance, Dijkstra requires all edge weights to be non-negative.',
          keywords: 'dijkstra greedy lock-in negative edge weights shortest path',
        },
        {
          documentId: doc.id,
          pageNumber: 22,
          chunkIndex: 1,
          chunkText:
            'Bellman-Ford algorithm relaxes every edge V minus 1 times in O(V·E) time. A final V-th pass detects negative-weight cycles: if any distance still decreases, the graph contains a reachable negative cycle.',
          keywords: 'bellman-ford relaxation negative cycle complexity v-1',
        },
      ]);
    }
  }

  // 13. Chat Threads & Messages
  const existingThreads = await db.select().from(chatThreads).limit(1);
  if (existingThreads.length === 0) {
    const [thread] = await db
      .insert(chatThreads)
      .values({
        studentId: ananyaId,
        courseId: courseByCode.get('CS301')!,
        title: 'Unit 3 · Dijkstra vs Bellman-Ford',
      })
      .returning();
    if (thread) {
      await db.insert(chatMessages).values([
        {
          threadId: thread.id,
          role: 'user',
          content: 'Why does Dijkstra fail when there is a negative edge weight?',
          citationsJson: [],
        },
        {
          threadId: thread.id,
          role: 'assistant',
          content:
            'Great question! Dijkstra locks in the closest unvisited node immediately, assuming no later path can be shorter. A negative edge discovered later can reduce that distance, which is why Bellman-Ford relaxes all edges V − 1 times instead. (Estimate, not a guarantee)',
          citationsJson: [
            {
              ref: 1,
              document: 'CS301_Unit3_Shortest_Paths.pdf',
              page: 14,
              excerpt: 'Dijkstra selects the unvisited vertex with the smallest tentative distance and finalizes it permanently.',
            },
          ],
        },
      ]);
    }
  }

  // 14. Notes & Bookmarks
  const existingNotes = await db.select().from(notes).limit(1);
  if (existingNotes.length === 0) {
    const insertedNotes = await db
      .insert(notes)
      .values([
        {
          courseId: courseByCode.get('CS301')!,
          uploadedByUserId: userByEmail.get('ramesh.nair@edupredict.edu')!,
          title: 'Unit 3 Shortest Paths Summary Sheet',
          summary: 'Concise comparison of BFS, Dijkstra, Bellman-Ford, and Floyd-Warshall with edge-case tips.',
          markdownBody: '# Shortest Paths\n- **Dijkstra**: O(E log V), non-negative weights\n- **Bellman-Ford**: O(V·E), handles negative edges & detects cycles',
          noteType: 'notes',
          isDirectLink: false,
        },
        {
          courseId: courseByCode.get('CS304')!,
          uploadedByUserId: userByEmail.get('arun.prasad@edupredict.edu')!,
          title: 'Deadlock & Banker’s Algorithm Worked Examples',
          summary: 'Step-by-step safety-sequence tables and resource allocation graphs for exam prep.',
          markdownBody: '# Banker’s Algorithm\nCompute `Need = Max - Allocation` and find a safe execution sequence.',
          noteType: 'slides',
          isDirectLink: false,
        },
        {
          courseId: courseByCode.get('CS307')!,
          uploadedByUserId: userByEmail.get('meera.devi@edupredict.edu')!,
          title: 'Interactive CIDR Subnet Calculator',
          summary: 'Verified external practice lab for Classless Inter-Domain Routing masks.',
          fileUrl: 'https://developer.mozilla.org/en-US/docs/Glossary/CIDR',
          noteType: 'link',
          isDirectLink: true,
        },
      ])
      .returning();

    if (insertedNotes[0]) {
      await db
        .insert(bookmarks)
        .values({ userId: userByEmail.get('ananya.krishnan@edupredict.edu')!, noteId: insertedNotes[0].id })
        .onConflictDoNothing();
    }
  }

  // 15. Placement Drives & Applications
  const existingDrives = await db.select().from(drives).limit(1);
  if (existingDrives.length === 0) {
    const insertedDrives = await db
      .insert(drives)
      .values([
        {
          company: 'Zoho Corporation',
          roleTitle: 'Software Developer Intern',
          packageLpa: 9.5,
          minCgpa: 7.5,
          requiredSkillsJson: ['Data Structures', 'Java', 'SQL', 'Problem Solving'],
          location: 'Chennai',
          driveDate: '2027-02-05',
          status: 'open',
          description: 'Product engineering track focusing on backend APIs, distributed storage, and clean UI craft.',
        },
        {
          company: 'Freshworks',
          roleTitle: 'Frontend Engineering Intern',
          packageLpa: 11.0,
          minCgpa: 8.0,
          requiredSkillsJson: ['React', 'TypeScript', 'CSS', 'REST APIs'],
          location: 'Chennai / Hybrid',
          driveDate: '2027-02-12',
          status: 'open',
          description: 'Build accessible customer-support dashboards with React, TypeScript, and modern design systems.',
        },
        {
          company: 'Thoughtworks',
          roleTitle: 'Graduate Application Developer',
          packageLpa: 12.2,
          minCgpa: 7.8,
          requiredSkillsJson: ['TypeScript', 'PostgreSQL', 'Testing', 'Algorithms'],
          location: 'Bengaluru',
          driveDate: '2027-02-20',
          status: 'upcoming',
          description: 'Agile consulting role emphasizing pair programming, automated testing, and resilient architectures.',
        },
      ])
      .returning();

    if (insertedDrives[0]) {
      await db
        .insert(applications)
        .values({ driveId: insertedDrives[0].id, studentId: ananyaId, matchScore: 88, status: 'applied' })
        .onConflictDoNothing();
    }
  }

  // 16. Resume & Versions
  const existingResume = await db.select().from(resumes).where(eq(resumes.studentId, ananyaId)).limit(1);
  if (existingResume.length === 0) {
    const [res] = await db
      .insert(resumes)
      .values({
        studentId: ananyaId,
        fullName: 'Ananya Krishnan',
        headline: 'B.Tech CSE · Full-Stack & Systems Enthusiast',
        email: 'ananya.krishnan@edupredict.edu',
        phone: '+91 98401 44520',
        githubUrl: 'https://github.com/ananyak-dev',
        linkedinUrl: 'https://linkedin.com/in/ananyak-dev',
        targetRole: 'Software Engineering Intern',
        summary:
          'B.Tech CSE student (CGPA 8.64) building accessible React, TypeScript, and PostgreSQL web apps with strong foundations in graph algorithms and operating systems.',
        educationJson: [
          {
            degree: 'B.Tech Computer Science & Engineering',
            school: 'EduPredict Partner Institute',
            period: '2023 – 2027',
            score: 'CGPA 8.64 / 10',
          },
        ],
        skillsJson: ['TypeScript', 'React', 'Python', 'PostgreSQL', 'Data Structures', 'Operating Systems'],
        projectsJson: [
          {
            title: 'Campus QR Attendance Tracker',
            stack: 'React · Express · PostgreSQL',
            impact: 'Cut manual roll-call time by 70% with signed, short-lived QR codes.',
          },
          {
            title: 'Shortest Path Visualizer',
            stack: 'TypeScript · SVG Canvas',
            impact: 'Animated step-by-step comparisons of Dijkstra and Bellman-Ford relaxations.',
          },
        ],
        atsScore: 87,
      })
      .returning();

    if (res) {
      await db.insert(resumeVersions).values([
        {
          resumeId: res.id,
          versionNumber: 1,
          label: 'Baseline Draft',
          note: 'First career center template',
          snapshotJson: { summary: 'CSE student interested in software internships.', skillsCount: 4, atsScore: 76 },
        },
        {
          resumeId: res.id,
          versionNumber: 2,
          label: 'Placement Ready v2',
          note: 'Added quantified impact bullets and PostgreSQL skills',
          snapshotJson: {
            summary:
              'B.Tech CSE student (CGPA 8.64) building accessible React, TypeScript, and PostgreSQL web apps with strong foundations in graph algorithms and operating systems.',
            skillsCount: 6,
            atsScore: 87,
          },
        },
      ]);
    }
  }

  // 17. Wellbeing mood check-ins (strictly private, never used by ML)
  const existingMoods = await db.select().from(moodCheckins).limit(1);
  if (existingMoods.length === 0) {
    await db.insert(moodCheckins).values([
      {
        studentId: ananyaId,
        mood: 'focused',
        energy: 4,
        reflection: 'Finished shortest paths revision smoothly with short breaks.',
        studyHoursToday: 4.5,
        restHoursToday: 7.5,
      },
      {
        studentId: ananyaId,
        mood: 'calm',
        energy: 4,
        reflection: 'Breathing reset helped clear pre-quiz tension.',
        studyHoursToday: 3.5,
        restHoursToday: 8.0,
      },
    ]);
  }

  // 18. Predictions (synthetic regression output — mood data NEVER included)
  const existingPreds = await db.select().from(predictions).limit(1);
  if (existingPreds.length === 0) {
    await db.insert(predictions).values([
      {
        studentId: ananyaId,
        modelVersion: 'rf-v1.0-synthetic',
        predictedGpa: 8.78,
        rangeLow: 8.58,
        rangeHigh: 8.96,
        confidencePct: 86,
        modelMae: 0.18,
        modelR2: 0.87,
        factorsJson: [
          { name: 'Attendance (92.4%)', impact: 0.28, direction: 'up', detail: 'Well above the 75% safe threshold' },
          { name: 'Internal Marks (84.8%)', impact: 0.34, direction: 'up', detail: 'Strong scores in CS301 & MA302' },
          { name: 'Quiz Consistency (87.2%)', impact: 0.19, direction: 'up', detail: 'Steady improvement over last 4 weeks' },
          { name: 'Previous GPA (8.51)', impact: 0.15, direction: 'up', detail: 'Consistent upward semester trend' },
        ],
        subjectForecastJson: [
          { code: 'CS301', title: 'Data Structures & Algorithms', predictedGrade: 'O', score: 91 },
          { code: 'CS304', title: 'Operating Systems', predictedGrade: 'A+', score: 83 },
          { code: 'CS307', title: 'Computer Networks', predictedGrade: 'A', score: 78 },
          { code: 'MA302', title: 'Linear Algebra & Discrete Math', predictedGrade: 'O', score: 93 },
          { code: 'CS312', title: 'Cloud Computing Foundations', predictedGrade: 'A+', score: 85 },
        ],
        isWhatIf: false,
      },
    ]);
  }

  // 19. Audit Logs
  const existingLogs = await db.select().from(auditLogs).limit(1);
  if (existingLogs.length === 0) {
    await db.insert(auditLogs).values([
      {
        actorUserId: userByEmail.get('admin.office@edupredict.edu')!,
        action: 'SYSTEM_SEEDED',
        entityType: 'database',
        entityId: 'phase-1',
        metadataJson: { note: 'Initial EduPredict AI 3.0 demo seed applied' },
      },
    ]);
  }

  console.log('EduPredict AI 3.0 seed complete!');
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
