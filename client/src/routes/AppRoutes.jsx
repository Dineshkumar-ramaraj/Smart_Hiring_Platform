import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout.jsx';
import AppLayout from '../layouts/AppLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import PublicRoute from './PublicRoute.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import LandingPage from '../pages/LandingPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';

const DashboardPage = lazy(() => import('../pages/DashboardPage.jsx'));
const ResumePage = lazy(() => import('../pages/ResumePage.jsx'));
const InterviewsListPage = lazy(() => import('../pages/InterviewsListPage.jsx'));
const CreateInterviewPage = lazy(() => import('../pages/CreateInterviewPage.jsx'));
const LiveInterviewPage = lazy(() => import('../pages/LiveInterviewPage.jsx'));
const InterviewLobbyPage = lazy(() => import('../pages/InterviewLobbyPage.jsx'));
const InterviewReportPage = lazy(() => import('../pages/InterviewReportPage.jsx'));
const HistoryPage = lazy(() => import('../pages/HistoryPage.jsx'));
const CodingProblemsPage = lazy(() => import('../pages/CodingProblemsPage.jsx'));
const CodingWorkspacePage = lazy(() => import('../pages/CodingWorkspacePage.jsx'));
const AnalyticsPage = lazy(() => import('../pages/AnalyticsPage.jsx'));
const ProfilePage = lazy(() => import('../pages/ProfilePage.jsx'));
const SettingsPage = lazy(() => import('../pages/SettingsPage.jsx'));

export default function AppRoutes() {
  return (
    <Suspense fallback={<LoadingSpinner label="Loading page..." />}>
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
          path="/interviews/:id/lobby"
          element={
            <ProtectedRoute>
              <InterviewLobbyPage />
            </ProtectedRoute>
          }
        />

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
    </Suspense>
  );
}
