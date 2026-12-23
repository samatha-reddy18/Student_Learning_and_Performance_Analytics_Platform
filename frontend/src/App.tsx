import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { LoadingSpinner } from './components/ui';
import { UserRole } from './types';

import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { ManageUsersPage } from './pages/admin/ManageUsersPage';
import { ManageCoursesPage } from './pages/admin/ManageCoursesPage';
import { ManageEnrollmentsPage } from './pages/admin/ManageEnrollmentsPage';
import { InstructorDashboard } from './pages/instructor/InstructorDashboard';
import { MaterialsPage } from './pages/instructor/MaterialsPage';
import { AIQuestionStudioPage } from './pages/instructor/AIQuestionStudioPage';
import { QuestionBankPage } from './pages/instructor/QuestionBankPage';
import { AssessmentsPage } from './pages/instructor/AssessmentsPage';
import { AssessmentDetailPage } from './pages/instructor/AssessmentDetailPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { MyCoursesPage } from './pages/student/MyCoursesPage';
import { CourseDetailPage } from './pages/student/CourseDetailPage';
import { StudentAssessmentsPage } from './pages/student/StudentAssessmentsPage';
import { TakeAssessmentPage } from './pages/student/TakeAssessmentPage';
import { AssessmentResultPage } from './pages/student/AssessmentResultPage';
import { RecommendationsPage } from './pages/student/RecommendationsPage';
import { ReportsPage } from './pages/shared/ReportsPage';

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
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route path="/dashboard" element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />

            {/* Admin */}
            <Route path="/admin/users" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManageUsersPage /></ProtectedRoute>} />
            <Route path="/admin/courses" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManageCoursesPage /></ProtectedRoute>} />
            <Route path="/admin/enrollments" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManageEnrollmentsPage /></ProtectedRoute>} />

            {/* Instructor & Admin */}
            <Route path="/instructor/materials" element={<ProtectedRoute allowedRoles={['INSTRUCTOR', 'ADMIN']}><MaterialsPage /></ProtectedRoute>} />
            <Route path="/instructor/ai-studio" element={<ProtectedRoute allowedRoles={['INSTRUCTOR', 'ADMIN']}><AIQuestionStudioPage /></ProtectedRoute>} />
            <Route path="/instructor/questions" element={<ProtectedRoute allowedRoles={['INSTRUCTOR', 'ADMIN']}><QuestionBankPage /></ProtectedRoute>} />
            <Route path="/instructor/assessments" element={<ProtectedRoute allowedRoles={['INSTRUCTOR', 'ADMIN']}><AssessmentsPage /></ProtectedRoute>} />
            <Route path="/instructor/assessments/:id" element={<ProtectedRoute allowedRoles={['INSTRUCTOR', 'ADMIN']}><AssessmentDetailPage /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute allowedRoles={['INSTRUCTOR', 'ADMIN']}><ReportsPage /></ProtectedRoute>} />

            {/* Student */}
            <Route path="/student/courses" element={<ProtectedRoute allowedRoles={['STUDENT']}><MyCoursesPage /></ProtectedRoute>} />
            <Route path="/student/courses/:id" element={<ProtectedRoute allowedRoles={['STUDENT']}><CourseDetailPage /></ProtectedRoute>} />
            <Route path="/student/assessments" element={<ProtectedRoute allowedRoles={['STUDENT']}><StudentAssessmentsPage /></ProtectedRoute>} />
            <Route path="/student/assessments/:id/take" element={<ProtectedRoute allowedRoles={['STUDENT']}><TakeAssessmentPage /></ProtectedRoute>} />
            <Route path="/student/recommendations" element={<ProtectedRoute allowedRoles={['STUDENT']}><RecommendationsPage /></ProtectedRoute>} />

            {/* Shared Results Viewer (RBAC & results_released enforced by backend) */}
            <Route path="/attempts/:attemptId/result" element={<ProtectedRoute><AssessmentResultPage /></ProtectedRoute>} />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
