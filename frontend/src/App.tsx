import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';
import { Layout } from './components/Layout';
import { LoadingSpinner } from './components/ui';
import { UserRole } from './types';

import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { StudentManagementPage } from './pages/admin/StudentManagementPage';
import { InstructorManagementPage } from './pages/admin/InstructorManagementPage';
import { ManageCoursesPage } from './pages/admin/ManageCoursesPage';
import { CourseAssignmentPage } from './pages/admin/CourseAssignmentPage';
import { ManageEnrollmentsPage } from './pages/admin/ManageEnrollmentsPage';
import { AdminInstructorActivitiesPage } from './pages/admin/AdminInstructorActivitiesPage';
import { AdminMaterialsPage } from './pages/admin/AdminMaterialsPage';
import { AssessmentMonitoringPage } from './pages/admin/AssessmentMonitoringPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminProfilePage } from './pages/admin/AdminProfilePage';
import { InstructorDashboard } from './pages/instructor/InstructorDashboard';
import { InstructorCoursesPage } from './pages/instructor/InstructorCoursesPage';
import { TopicManagementPage } from './pages/instructor/TopicManagementPage';
import { MaterialsPage } from './pages/instructor/MaterialsPage';
import { AIQuestionStudioPage } from './pages/instructor/AIQuestionStudioPage';
import { QuestionBankPage } from './pages/instructor/QuestionBankPage';
import { AssessmentsPage } from './pages/instructor/AssessmentsPage';
import { AssessmentDetailPage } from './pages/instructor/AssessmentDetailPage';
import { StudentPerformancePage } from './pages/instructor/StudentPerformancePage';
import { InstructorProfilePage } from './pages/instructor/InstructorProfilePage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { MyCoursesPage } from './pages/student/MyCoursesPage';
import { CourseDetailPage } from './pages/student/CourseDetailPage';
import { StudentMaterialsPage } from './pages/student/StudentMaterialsPage';
import { StudentAssessmentsPage } from './pages/student/StudentAssessmentsPage';
import { TakeAssessmentPage } from './pages/student/TakeAssessmentPage';
import { MyResultsPage } from './pages/student/MyResultsPage';
import { AcademicProgressPage } from './pages/student/AcademicProgressPage';
import { AssessmentResultPage } from './pages/student/AssessmentResultPage';
import { RecommendationsPage } from './pages/student/RecommendationsPage';
import { StudentProfilePage } from './pages/student/StudentProfilePage';
import { ReportsPage } from './pages/shared/ReportsPage';
import { ChatPage } from './pages/chat/ChatPage';

const ProtectedRoute: React.FC<{
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Layout>{children}</Layout>;
};

const DashboardRouter: React.FC = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <AdminDashboard />;
  if (user.role === 'INSTRUCTOR') return <InstructorDashboard />;
  return <StudentDashboard />;
};

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/change-password" element={<ProtectedRoute><ChangePasswordPage /></ProtectedRoute>} />

            <Route path="/dashboard" element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />

            {/* Admin (10 Dedicated Modules) */}
            <Route path="/admin/students" element={<ProtectedRoute allowedRoles={['ADMIN']}><StudentManagementPage /></ProtectedRoute>} />
            <Route path="/admin/instructors" element={<ProtectedRoute allowedRoles={['ADMIN']}><InstructorManagementPage /></ProtectedRoute>} />
            <Route path="/admin/courses" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManageCoursesPage /></ProtectedRoute>} />
            <Route path="/admin/assignments" element={<ProtectedRoute allowedRoles={['ADMIN']}><CourseAssignmentPage /></ProtectedRoute>} />
            <Route path="/admin/enrollments" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManageEnrollmentsPage /></ProtectedRoute>} />
            <Route path="/admin/activities" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminInstructorActivitiesPage /></ProtectedRoute>} />
            <Route path="/admin/materials" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminMaterialsPage /></ProtectedRoute>} />
            <Route path="/admin/assessments" element={<ProtectedRoute allowedRoles={['ADMIN']}><AssessmentMonitoringPage /></ProtectedRoute>} />
            <Route path="/admin/analytics" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminAnalyticsPage /></ProtectedRoute>} />
            <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminReportsPage /></ProtectedRoute>} />
            <Route path="/admin/profile" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminProfilePage /></ProtectedRoute>} />

            {/* Instructor (Strictly Assigned Courses) */}
            <Route path="/instructor/courses" element={<ProtectedRoute allowedRoles={['INSTRUCTOR']}><InstructorCoursesPage /></ProtectedRoute>} />
            <Route path="/instructor/topics" element={<ProtectedRoute allowedRoles={['INSTRUCTOR']}><TopicManagementPage /></ProtectedRoute>} />
            <Route path="/instructor/materials" element={<ProtectedRoute allowedRoles={['INSTRUCTOR']}><MaterialsPage /></ProtectedRoute>} />
            <Route path="/instructor/ai-studio" element={<ProtectedRoute allowedRoles={['INSTRUCTOR']}><AIQuestionStudioPage /></ProtectedRoute>} />
            <Route path="/instructor/questions" element={<ProtectedRoute allowedRoles={['INSTRUCTOR']}><QuestionBankPage /></ProtectedRoute>} />
            <Route path="/instructor/assessments" element={<ProtectedRoute allowedRoles={['INSTRUCTOR']}><AssessmentsPage /></ProtectedRoute>} />
            <Route path="/instructor/assessments/:id" element={<ProtectedRoute allowedRoles={['INSTRUCTOR']}><AssessmentDetailPage /></ProtectedRoute>} />
            <Route path="/instructor/performance" element={<ProtectedRoute allowedRoles={['INSTRUCTOR']}><StudentPerformancePage /></ProtectedRoute>} />
            <Route path="/instructor/profile" element={<ProtectedRoute allowedRoles={['INSTRUCTOR']}><InstructorProfilePage /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute allowedRoles={['INSTRUCTOR', 'ADMIN']}><ReportsPage /></ProtectedRoute>} />

            {/* Student */}
            <Route path="/student/courses" element={<ProtectedRoute allowedRoles={['STUDENT']}><MyCoursesPage /></ProtectedRoute>} />
            <Route path="/student/courses/:id" element={<ProtectedRoute allowedRoles={['STUDENT']}><CourseDetailPage /></ProtectedRoute>} />
            <Route path="/student/materials" element={<ProtectedRoute allowedRoles={['STUDENT']}><StudentMaterialsPage /></ProtectedRoute>} />
            <Route path="/student/assessments" element={<ProtectedRoute allowedRoles={['STUDENT']}><StudentAssessmentsPage /></ProtectedRoute>} />
            <Route path="/student/assessments/:id/take" element={<ProtectedRoute allowedRoles={['STUDENT']}><TakeAssessmentPage /></ProtectedRoute>} />
            <Route path="/student/results" element={<ProtectedRoute allowedRoles={['STUDENT']}><MyResultsPage /></ProtectedRoute>} />
            <Route path="/student/progress" element={<ProtectedRoute allowedRoles={['STUDENT']}><AcademicProgressPage /></ProtectedRoute>} />
            <Route path="/student/recommendations" element={<ProtectedRoute allowedRoles={['STUDENT']}><RecommendationsPage /></ProtectedRoute>} />
            <Route path="/student/profile" element={<ProtectedRoute allowedRoles={['STUDENT']}><StudentProfilePage /></ProtectedRoute>} />

            {/* Chat — all roles */}
            <Route path="/chat" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />

            {/* Shared Results Viewer (RBAC & results_released enforced by backend) */}
            <Route path="/attempts/:attemptId/result" element={<ProtectedRoute><AssessmentResultPage /></ProtectedRoute>} />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
