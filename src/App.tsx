import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { AppModals } from './components/AppModals';
import { LoginScreen } from './screens/LoginScreen';
import { StudentDashboard } from './screens/StudentDashboard';
import { AcademicOverview } from './screens/AcademicOverview';
import { AITutorChat } from './screens/AITutorChat';
import { AIVoiceAssistant } from './screens/AIVoiceAssistant';
import { StudyPlanner } from './screens/StudyPlanner';
import { ExamSchedule } from './screens/ExamSchedule';
import { NotesLinks } from './screens/NotesLinks';
import { ResumeBuilder } from './screens/ResumeBuilder';
import { VersionHistory } from './screens/VersionHistory';
import { Wellbeing } from './screens/Wellbeing';
import { FacultyDashboard } from './screens/FacultyDashboard';
import { AdminDashboard } from './screens/AdminDashboard';
import { StaffDirectory } from './screens/StaffDirectory';
import { AboutUs } from './screens/AboutUs';
import { PerformancePrediction } from './screens/PerformancePrediction';
import { MockTests } from './screens/MockTests';
import { TestResults } from './screens/TestResults';
import { PlacementHub } from './screens/PlacementHub';
import { AdminUsersRoles } from './screens/AdminUsersRoles';
import { AdminDepartments } from './screens/AdminDepartments';
import { SyllabusUpload } from './screens/SyllabusUpload';
import { MockAnalytics } from './screens/MockAnalytics';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function EduPartnerRouter() {
  const { activeScreen } = useApp();

  if (activeScreen === 'login') {
    return <LoginScreen />;
  }

  let screenNode = <StudentDashboard />;
  switch (activeScreen) {
    case 'academic':
      screenNode = <AcademicOverview />;
      break;
    case 'predictions':
      screenNode = <PerformancePrediction />;
      break;
    case 'mock-tests':
      screenNode = <MockTests />;
      break;
    case 'test-results':
      screenNode = <TestResults />;
      break;
    case 'placement':
      screenNode = <PlacementHub />;
      break;
    case 'ai-tutor':
      screenNode = <AITutorChat />;
      break;
    case 'ai-voice':
      screenNode = <AIVoiceAssistant />;
      break;
    case 'planner':
      screenNode = <StudyPlanner />;
      break;
    case 'exams':
      screenNode = <ExamSchedule />;
      break;
    case 'notes':
      screenNode = <NotesLinks />;
      break;
    case 'resume':
      screenNode = <ResumeBuilder />;
      break;
    case 'version-history':
      screenNode = <VersionHistory />;
      break;
    case 'wellbeing':
      screenNode = <Wellbeing />;
      break;
    case 'faculty-dashboard':
      screenNode = <FacultyDashboard />;
      break;
    case 'admin-dashboard':
      screenNode = <AdminDashboard />;
      break;
    case 'users-roles':
      screenNode = <AdminUsersRoles />;
      break;
    case 'departments':
      screenNode = <AdminDepartments />;
      break;
    case 'syllabus-upload':
      screenNode = <SyllabusUpload />;
      break;
    case 'mock-analytics':
      screenNode = <MockAnalytics />;
      break;
    case 'staff':
      screenNode = <StaffDirectory />;
      break;
    case 'about':
      screenNode = <AboutUs />;
      break;
    case 'student-dashboard':
    default:
      screenNode = <StudentDashboard />;
      break;
  }

  return (
    <AppShell>
      {screenNode}
      <AppModals />
    </AppShell>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppProvider>
            <EduPartnerRouter />
          </AppProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
