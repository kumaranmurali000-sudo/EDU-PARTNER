import type {
  AdminApproval,
  ChatThread,
  CourseNote,
  DirectLink,
  RememberNote,
  ResumeData,
  ResumeVersion,
  StaffMember,
  StudyBlock,
} from '../types';

export const STUDENT_AVATAR_URL = '/src/assets/images/student_avatar.jpg';
export const STUDY_BUDDY_IMAGE_URL = '/src/assets/images/study_buddy_landscape_1798533426968.jpg';

export const INITIAL_RESUME: ResumeData = {
  fullName: 'Ananya Krishnan',
  targetRole: 'Software Engineering Intern',
  emailLine: 'ananya.k@campus.edu.in • Roll 21CSE048 • Chennai, India',
  summary:
    'Junior Computer Science undergraduate (CGPA 8.74) focused on backend systems, graph algorithms, and accessible educational tools.',
  degree: 'B.Tech in Computer Science & Engineering',
  educationMeta: '2023 – 2027 • CGPA 8.74 / 10',
  projectTitle: 'Smart Campus Attendance & Study Predictor',
  projectDesc:
    'Built QR attendance workflows and a study-streak tracker with Python, FastAPI, and WCAG AA compliant UI components.',
  skills: ['Data Structures (86.7%)', 'Python & FastAPI', 'SQL & Systems'],
};

export const INITIAL_VERSIONS: ResumeVersion[] = [
  {
    id: 'v2-4',
    version: 'v2.4',
    timestamp: 'Today, 09:42 AM',
    tag: 'Current',
    headline: 'Added Smart Campus Capstone & Graph Quiz badge',
    reviewer: 'Ananya Krishnan',
    readiness: 88,
    summaryChanges: [
      {
        type: 'Added',
        section: 'Projects Section',
        detail:
          '"Smart Campus Attendance & Study Predictor" — Built with Python, FastAPI, and accessible dashboard components.',
      },
      {
        type: 'Updated',
        section: 'Verified Skills & Badges',
        detail:
          'Added "Graph Traversal Mastery (86.7%)" from CS301 Mock Test Run #4 to your verified skill badges.',
      },
    ],
    aiNote:
      'Adding measurable outcomes to your capstone increased your estimated placement readiness from 84% to 88%.',
    snapshot: INITIAL_RESUME,
  },
  {
    id: 'v2-3',
    version: 'v2.3',
    timestamp: 'Yesterday, 06:15 PM',
    tag: 'Auto-save',
    headline: 'Refined internship summary with AI Mentor feedback',
    reviewer: 'Ananya Krishnan',
    readiness: 86,
    summaryChanges: [
      {
        type: 'Updated',
        section: 'Career Summary',
        detail:
          'Tightened focus on backend systems, graph algorithms, and accessible educational tools.',
      },
    ],
    aiNote: 'Clear role alignment improved ATS keyword relevance for SWE Intern roles.',
    snapshot: {
      ...INITIAL_RESUME,
      summary:
        'Computer Science undergraduate (CGPA 8.74) specializing in algorithms, backend APIs, and inclusive web applications.',
    },
  },
  {
    id: 'v2-2',
    version: 'v2.2',
    timestamp: 'Dec 21, 04:30 PM',
    tag: 'Checkpoint',
    headline: 'Synced Semester 5 CGPA (8.74) & attendance',
    reviewer: 'Ananya Krishnan',
    readiness: 84,
    summaryChanges: [
      {
        type: 'Updated',
        section: 'Education',
        detail: 'Updated cumulative GPA to 8.74 / 10 after Sem 5 transcript release.',
      },
    ],
    aiNote: 'Consistent upward GPA trend from 8.12 to 8.74 strengthens recruiter screening.',
    snapshot: {
      ...INITIAL_RESUME,
      educationMeta: '2023 – 2027 • CGPA 8.74 / 10',
      skills: ['Data Structures', 'Python & FastAPI', 'SQL & Systems'],
    },
  },
  {
    id: 'v2-1',
    version: 'v2.1',
    timestamp: 'Dec 18, 11:20 AM',
    tag: 'Checkpoint',
    headline: 'Added bilingual English & Tamil portfolio bio',
    reviewer: 'Ananya Krishnan',
    readiness: 82,
    summaryChanges: [
      {
        type: 'Added',
        section: 'Profile',
        detail: 'Added bilingual outreach experience to campus capstone overview.',
      },
    ],
    aiNote: 'Accessibility and bilingual context help differentiate educational-tech projects.',
    snapshot: {
      ...INITIAL_RESUME,
      projectDesc:
        'Built bilingual EN/தமிழ் student dashboards and attendance tools with Python and FastAPI.',
      skills: ['Data Structures', 'Python', 'Web Accessibility'],
    },
  },
  {
    id: 'v2-0',
    version: 'v2.0',
    timestamp: 'Dec 12, 02:05 PM',
    tag: 'Baseline',
    headline: 'Initial Career DNA import from student profile',
    reviewer: 'Edu Partner Import',
    readiness: 82,
    summaryChanges: [
      {
        type: 'Added',
        section: 'Baseline Profile',
        detail: 'Imported academic record, contact line, and initial core skill set.',
      },
    ],
    aiNote: 'Baseline snapshot ready for iterative mock-test badge syncing.',
    snapshot: {
      ...INITIAL_RESUME,
      summary:
        'B.Tech CSE student interested in software engineering internships and systems programming.',
      projectTitle: 'Campus Course Planner',
      projectDesc: 'Prototype web tool for organizing semester assignments and exam dates.',
      skills: ['C++', 'Python', 'SQL'],
    },
  },
];

export const INITIAL_STUDY_BLOCKS: StudyBlock[] = [
  {
    id: 'b1',
    day: 'thu',
    course: 'CS301',
    title: 'CS301 • Bellman-Ford Recap',
    timeSlot: '09:00 AM – 10:00 AM',
    subtitle: 'Focus Area',
    icon: 'check_circle',
    done: true,
  },
  {
    id: 'b2',
    day: 'thu',
    course: 'CS304',
    title: 'CS304 • Deadlock Practice',
    timeSlot: '11:30 AM – 12:30 PM',
    subtitle: '12 Questions',
    icon: 'play_circle',
    done: false,
  },
  {
    id: 'b3',
    day: 'thu',
    course: 'MA302',
    title: 'MA302 • Eigenvalues Mock',
    timeSlot: '04:00 PM – 05:00 PM',
    subtitle: 'Timed Drill',
    icon: 'schedule',
    done: false,
  },
  {
    id: 'b4',
    day: 'thu',
    course: 'Review',
    title: 'Light Review & Flashcards',
    timeSlot: '07:30 PM – 08:00 PM',
    subtitle: 'Low Stress',
    icon: 'self_improvement',
    done: false,
  },
  {
    id: 'b5',
    day: 'fri',
    course: 'CS307',
    title: 'CS307 • Subnetting & CIDR Drill',
    timeSlot: '09:30 AM – 10:30 AM',
    subtitle: 'Focus Area • +4 pts',
    icon: 'network_node',
    done: false,
  },
  {
    id: 'b6',
    day: 'fri',
    course: 'CS301',
    title: 'CS301 • Graph Traversal Mock Run #5',
    timeSlot: '02:00 PM – 03:00 PM',
    subtitle: '15 Questions',
    icon: 'quiz',
    done: false,
  },
  {
    id: 'b7',
    day: 'sat',
    course: 'CS304',
    title: 'CS304 • Paging Numericals',
    timeSlot: '10:00 AM – 11:30 AM',
    subtitle: 'Finals Prep',
    icon: 'menu_book',
    done: false,
  },
  {
    id: 'b8',
    day: 'sat',
    course: 'Career',
    title: 'Career DNA • Capstone Metrics Update',
    timeSlot: '05:00 PM – 05:30 PM',
    subtitle: 'Placement Readiness',
    icon: 'work',
    done: false,
  },
];

export const INITIAL_REMEMBER_NOTES: RememberNote[] = [
  {
    id: 'r1',
    text: 'Bring signed Hall Ticket & College ID card to Main Block B-204.',
    meta: 'Dec 30 • Must Have',
    pinned: true,
    checked: false,
  },
  {
    id: 'r2',
    text: 'Carry non-programmable scientific calculator for MA302 Linear Algebra.',
    meta: 'Jan 08 • Exam Rule',
    pinned: true,
    checked: false,
  },
  {
    id: 'r3',
    text: 'Revise CS304 Deadlock & Paging numericals before Dec 29.',
    meta: 'Focus Area • High Priority',
    checked: false,
  },
  {
    id: 'r4',
    text: 'Reach exam hall 30 mins early (09:00 AM) for seat verification.',
    meta: 'Every Exam • Arrival',
    checked: false,
  },
];

export const INITIAL_COURSE_NOTES: CourseNote[] = [
  {
    id: 'n1',
    title: 'Trees, Graphs & Shortest Path',
    unitMeta: 'Unit 3–4 • Dr. Ramesh Nair',
    course: 'CS301',
    format: 'PDF • 2.4 MB',
    saved: true,
    content: `# CS301 Data Structures — Unit 3–4: Trees, Graphs & Shortest Paths\nFaculty: Dr. Ramesh Nair\n\n## Dijkstra vs Bellman-Ford\n- Dijkstra locks in a node's shortest distance as soon as it is popped from the priority queue. It assumes non-negative edge weights.\n- Bellman-Ford relaxes all E edges (V - 1) times, so it handles negative-weight edges safely.\n- A final V-th pass detects negative-weight cycles if any distance still decreases.\n\n## Key Complexity\n- Dijkstra (binary heap): O((V + E) log V)\n- Bellman-Ford: O(V * E)\n\nEdu Partner • Study Note Export`,
  },
  {
    id: 'n2',
    title: "Deadlock & Banker's Algorithm",
    unitMeta: 'Unit 4 • Arun Prasad',
    course: 'CS304',
    format: 'PDF • 1.8 MB',
    saved: true,
    content: `# CS304 Operating Systems — Unit 4: Deadlock & Banker's Algorithm\nFaculty: Arun Prasad\n\n## Coffman Conditions\n1. Mutual Exclusion\n2. Hold and Wait\n3. No Preemption\n4. Circular Wait\n\n## Banker's Safety Algorithm\n- Need[i] = Max[i] - Allocation[i]\n- Find a process i with Need[i] <= Work; simulate completion by Work += Allocation[i].\n- If all processes finish, the system is in a safe state.\n\nEdu Partner • Study Note Export`,
  },
  {
    id: 'n3',
    title: 'TCP Congestion & Subnetting',
    unitMeta: 'Unit 2 • Dr. Meera Devi',
    course: 'CS307',
    format: 'Slides • 3.1 MB',
    saved: false,
    content: `# CS307 Computer Networks — Unit 2: TCP Congestion & Subnetting\nFaculty: Dr. Meera Devi\n\n## CIDR Masks Quick Guide\n- /24 -> 256 addresses (254 usable)\n- /25 -> 128 addresses (126 usable)\n- /26 -> 64 addresses (62 usable)\n- /27 -> 32 addresses (30 usable)\n\n## TCP Congestion Phases\n- Slow Start (exponential cwnd growth)\n- Congestion Avoidance (AIMD linear growth)\n- Fast Retransmit & Fast Recovery on 3 duplicate ACKs.\n\nEdu Partner • Study Note Export`,
  },
  {
    id: 'n4',
    title: 'Eigenvalues & Diagonalization',
    unitMeta: 'Unit 5 • Prof. Kavitha M.',
    course: 'MA302',
    format: 'Formula PDF • 940 KB',
    saved: false,
    content: `# MA302 Linear Algebra — Unit 5: Eigenvalues & Diagonalization\nFaculty: Prof. Kavitha M.\n\n## Core Equations\n- Characteristic equation: det(A - λI) = 0\n- Trace(A) = Σ λi, det(A) = Π λi\n- Diagonalizable iff A has n linearly independent eigenvectors: A = P D P⁻¹\n\nEdu Partner • Study Note Export`,
  },
];

export const INITIAL_DIRECT_LINKS: DirectLink[] = [
  {
    id: 'l1',
    title: 'NPTEL Data Structures',
    meta: 'nptel.ac.in • Video & PDF',
    url: 'https://nptel.ac.in',
  },
  {
    id: 'l2',
    title: 'OS: Three Easy Pieces',
    meta: 'cs.wisc.edu • Free Textbook',
    url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/',
  },
  {
    id: 'l3',
    title: 'MIT OCW Linear Algebra',
    meta: 'ocw.mit.edu • Problem Sets',
    url: 'https://ocw.mit.edu',
  },
  {
    id: 'l4',
    title: 'Sem 6 Question Bank',
    meta: 'Portal Archive • 2021–2025',
    url: '#notes',
  },
];

export const INITIAL_CHAT_THREADS: ChatThread[] = [
  {
    id: 't1',
    title: 'Dijkstra vs Bellman-Ford',
    subtitle: 'CS301 • Active now',
    messages: [
      {
        id: 'm1',
        role: 'user',
        text: 'Why did Q7 in my mock test say Dijkstra fails on negative-weight edges?',
        timestamp: '10:18 AM',
      },
      {
        id: 'm2',
        role: 'assistant',
        text: "Great question! Dijkstra locks in a node's shortest distance as soon as it is popped from the priority queue. If a later path uses a negative-weight edge, Dijkstra cannot revisit that locked node—whereas Bellman-Ford relaxes all edges V−1 times [1][2].",
        timestamp: '10:18 AM',
        citation: 'Study Buddy • Citation [1]',
      },
    ],
  },
  {
    id: 't2',
    title: 'Subnetting CIDR Masks',
    subtitle: 'CS307 • Yesterday',
    messages: [
      {
        id: 'm2-1',
        role: 'user',
        text: 'How many usable hosts fit inside a /26 subnet?',
        timestamp: 'Yesterday, 04:12 PM',
      },
      {
        id: 'm2-2',
        role: 'assistant',
        text: 'A /26 mask leaves 32 − 26 = 6 host bits. That gives 2⁶ = 64 total addresses, and subtracting the network and broadcast addresses leaves 62 usable hosts.',
        timestamp: 'Yesterday, 04:12 PM',
        citation: 'Study Buddy • CS307 Notes',
      },
    ],
  },
  {
    id: 't3',
    title: 'Deadlock Prevention',
    subtitle: 'CS304 • Dec 21',
    messages: [
      {
        id: 'm3-1',
        role: 'user',
        text: "What is the quickest way to remember Banker's Algorithm?",
        timestamp: 'Dec 21, 08:40 PM',
      },
      {
        id: 'm3-2',
        role: 'assistant',
        text: "Compute Need = Max − Allocation for each process, then look for any process whose Need is less than or equal to Available work. Simulate releasing its Allocation back into Work until every process finishes cleanly.",
        timestamp: 'Dec 21, 08:40 PM',
        citation: 'Study Buddy • Unit 4',
      },
    ],
  },
  {
    id: 't4',
    title: 'Eigenvalues Practice',
    subtitle: 'MA302 • Dec 19',
    messages: [
      {
        id: 'm4-1',
        role: 'user',
        text: 'How can I double-check my eigenvalues quickly in an exam?',
        timestamp: 'Dec 19, 06:05 PM',
      },
      {
        id: 'm4-2',
        role: 'assistant',
        text: 'Use two fast invariants: the sum of your eigenvalues must equal the trace (sum of main diagonal entries), and their product must equal det(A).',
        timestamp: 'Dec 19, 06:05 PM',
        citation: 'Study Buddy • MA302 Sheet',
      },
    ],
  },
];

export const INITIAL_ADMIN_APPROVALS: AdminApproval[] = [
  {
    id: 'a1',
    name: 'Prof. Kavitha M.',
    detail: 'Faculty Moderator Access',
    department: 'ECE Dept',
    status: 'pending',
  },
  {
    id: 'a2',
    name: 'Placement Cell Sync',
    detail: 'Campus Drive API Token',
    department: 'Career DNA',
    status: 'pending',
  },
  {
    id: 'a3',
    name: 'Dr. Ramesh N.',
    detail: 'CS301 Lead Faculty',
    department: 'CSE Dept',
    status: 'active',
  },
  {
    id: 'a4',
    name: 'QR Beacon Gateway',
    detail: 'Lecture Hall Attendance',
    department: 'Campus Ops',
    status: 'active',
  },
];

export const STAFF_MEMBERS: StaffMember[] = [
  {
    id: 's1',
    initials: 'RN',
    name: 'Dr. Ramesh Nair',
    roleLine: 'CSE • Lead Faculty',
    department: 'CSE',
    subject: 'CS301 Data Structures',
    availability: 'Available',
    officeHours: 'Tue & Thu • 03:00 PM – 05:00 PM',
    email: 'ramesh.nair@campus.edu.in',
    room: 'CSE Block • Cabin 204',
  },
  {
    id: 's2',
    initials: 'KM',
    name: 'Prof. Kavitha M.',
    roleLine: 'ECE • Associate Prof',
    department: 'ECE',
    subject: 'EC304 Signals & Systems',
    availability: 'In Class',
    officeHours: 'Mon & Wed • 02:00 PM – 03:30 PM',
    email: 'kavitha.m@campus.edu.in',
    room: 'ECE Block • Room 112',
  },
  {
    id: 's3',
    initials: 'AP',
    name: 'Arun Prasad',
    roleLine: 'CSE • Lab Instructor',
    department: 'CSE',
    subject: 'CS304 OS Lab • Lab-02',
    availability: 'Office Hours',
    officeHours: 'Daily • 11:00 AM – 12:30 PM',
    email: 'arun.prasad@campus.edu.in',
    room: 'CS Lab Annex • Lab-02',
  },
  {
    id: 's4',
    initials: 'MD',
    name: 'Dr. Meera Devi',
    roleLine: 'IT • Placement Advisor',
    department: 'IT',
    subject: 'Career DNA & Mock Panels',
    availability: 'Available',
    officeHours: 'Wed & Fri • 01:30 PM – 04:00 PM',
    email: 'meera.devi@campus.edu.in',
    room: 'Placement Cell • Suite 105',
  },
];

export const EXAM_SCHEDULE = [
  {
    code: 'CS301',
    name: 'CS301 • Data Structures',
    meta: 'Core • Forenoon Session',
    type: 'core' as const,
    date: 'Dec 30',
    time: '09:30 AM',
    hall: 'Main Block B-204',
    seat: 'Seat 18',
    status: 'In 6 days',
    soon: true,
  },
  {
    code: 'CS304',
    name: 'CS304 • Operating Systems',
    meta: 'Core • Forenoon Session',
    type: 'core' as const,
    date: 'Jan 02',
    time: '09:30 AM',
    hall: 'Main Block B-204',
    seat: 'Seat 18',
    status: 'Scheduled',
    soon: false,
  },
  {
    code: 'CS307',
    name: 'CS307 • Computer Networks',
    meta: 'Core • Forenoon Session',
    type: 'core' as const,
    date: 'Jan 05',
    time: '09:30 AM',
    hall: 'CS Lab Annex',
    seat: 'Seat 12',
    status: 'Scheduled',
    soon: false,
  },
  {
    code: 'MA302',
    name: 'MA302 • Linear Algebra',
    meta: 'Core • Afternoon Session',
    type: 'core' as const,
    date: 'Jan 08',
    time: '02:00 PM',
    hall: 'Main Block A-102',
    seat: 'Seat 24',
    status: 'Scheduled',
    soon: false,
  },
  {
    code: 'CS312',
    name: 'CS312 • Cloud Computing',
    meta: 'Elective • Forenoon Session',
    type: 'elective' as const,
    date: 'Jan 11',
    time: '09:30 AM',
    hall: 'Main Block C-301',
    seat: 'Seat 09',
    status: 'Scheduled',
    soon: false,
  },
];

export const MOCK_QUIZ_QUESTIONS = [
  {
    id: 'q1',
    question: 'Why does Dijkstra’s algorithm fail when a graph contains negative-weight edges?',
    options: [
      'It requires an adjacency matrix instead of a list',
      'It permanently locks a node’s shortest distance when popped from the queue',
      'It can only handle directed acyclic graphs',
      'It loops infinitely on positive cycles',
    ],
    answer: 1,
    explanation:
      'Once Dijkstra finalizes a vertex, it assumes no later path can shorten its distance — which fails if a negative edge is encountered later.',
  },
  {
    id: 'q2',
    question: 'How many edge-relaxation passes does Bellman-Ford run on a graph with V vertices before cycle detection?',
    options: ['log V passes', 'V − 1 passes', 'V + 1 passes', 'E passes'],
    answer: 1,
    explanation:
      'Any simple shortest path contains at most V − 1 edges, so relaxing every edge V − 1 times guarantees optimal distances without negative cycles.',
  },
  {
    id: 'q3',
    question: 'What happens if a V-th relaxation pass in Bellman-Ford still reduces any distance?',
    options: [
      'The graph is disconnected',
      'A negative-weight cycle is reachable from the source',
      'All edge weights are identical',
      'The priority queue overflowed',
    ],
    answer: 1,
    explanation:
      'If a distance can still decrease on the V-th pass, there exists a reachable cycle with total negative weight.',
  },
];
