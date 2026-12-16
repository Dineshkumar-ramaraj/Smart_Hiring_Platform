import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout.jsx';
import AppLayout from '../layouts/AppLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import PublicRoute from './PublicRoute.jsx';
import LandingPage from '../pages/LandingPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import ResumePage from '../pages/ResumePage.jsx';
import InterviewsListPage from '../pages/InterviewsListPage.jsx';
import CreateInterviewPage from '../pages/CreateInterviewPage.jsx';
import LiveInterviewPage from '../pages/LiveInterviewPage.jsx';
import InterviewReportPage from '../pages/InterviewReportPage.jsx';
import HistoryPage from '../pages/HistoryPage.jsx';
import CodingProblemsPage from '../pages/CodingProblemsPage.jsx';
import CodingWorkspacePage from '../pages/CodingWorkspacePage.jsx';
import AnalyticsPage from '../pages/AnalyticsPage.jsx';
import ProfilePage from '../pages/ProfilePage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <PublicLayout>
            <LandingPage />
          </PublicLayout>
        }
      />

      <Route
        path="/login"
        element={
          <PublicRoute>
            <PublicLayout>
              <LoginPage />
            </PublicLayout>
          </PublicRoute>
        }
      />

      <Route
        path="/register"
        element={
          <PublicRoute>
            <PublicLayout>
              <RegisterPage />
            </PublicLayout>
          </PublicRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/interviews" element={<InterviewsListPage />} />
        <Route path="/interviews/create" element={<CreateInterviewPage />} />
        <Route path="/interviews/:id/report" element={<InterviewReportPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/coding" element={<CodingProblemsPage />} />
        <Route path="/coding/:id" element={<CodingWorkspacePage />} />
        <Route path="/resume" element={<ResumePage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route
        path="/interviews/:id"
        element={
          <ProtectedRoute>
            <LiveInterviewPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
