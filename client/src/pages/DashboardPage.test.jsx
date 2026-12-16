import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import DashboardPage from './DashboardPage.jsx';
import { analyticsApi } from '../api/analyticsApi.js';

function renderDashboard(user = { id: 'u1', name: 'Sam Developer', email: 'sam@example.com' }) {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={{ user, isAuthenticated: true, initializing: false }}>
        <DashboardPage />
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('DashboardPage (Phase 3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders empty states cleanly for a brand-new user', async () => {
    vi.spyOn(analyticsApi, 'getOverview').mockResolvedValue({
      success: true,
      data: {
        summary: {
          totalInterviews: 0,
          completedInterviews: 0,
          averageScore: 0,
          codingAccuracy: 0,
          codingTotalSubmissions: 0,
          codingAcceptedSubmissions: 0,
          resumeStatus: null,
        },
        recentInterviews: [],
        scoreTrend: [],
        skillPerformance: [],
        strongAreas: [],
        weakAreas: [],
        learningRecommendations: [],
      },
    });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Sam Developer/i)).toBeInTheDocument();
      expect(screen.getByText('No completed interview scores yet')).toBeInTheDocument();
      expect(screen.getByText('No interviews started yet')).toBeInTheDocument();
      expect(screen.getByText('Not uploaded')).toBeInTheDocument();
    });
  });

  it('renders real backend metrics, recent interviews, and skill insights', async () => {
    vi.spyOn(analyticsApi, 'getOverview').mockResolvedValue({
      success: true,
      data: {
        summary: {
          totalInterviews: 3,
          completedInterviews: 2,
          averageScore: 86.5,
          codingAccuracy: 75,
          codingTotalSubmissions: 4,
          codingAcceptedSubmissions: 3,
          resumeStatus: {
            id: 'r1',
            fileName: 'sam_cv.pdf',
            status: 'ANALYZED',
          },
        },
        recentInterviews: [
          {
            id: 'i1',
            title: 'Full Stack Screening',
            jobRole: 'Full Stack Developer',
            difficulty: 'INTERMEDIATE',
            status: 'COMPLETED',
            overallScore: 88,
          },
        ],
        scoreTrend: [{ id: 'i1', label: 'Full Stack Screening', score: 88, date: '2026-12-12' }],
        skillPerformance: [{ category: 'React', averageScore: 90, attempts: 2 }],
        strongAreas: [{ name: 'React', score: 90 }],
        weakAreas: [{ name: 'System Design', score: 62 }],
        learningRecommendations: ['Practice Consistent Hashing'],
      },
    });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText('86.5%')).toBeInTheDocument();
      expect(screen.getByText('75%')).toBeInTheDocument();
      expect(screen.getByText('ANALYZED (sam_cv.pdf)')).toBeInTheDocument();
      expect(screen.getByText('Full Stack Screening')).toBeInTheDocument();
      expect(screen.getByText('System Design')).toBeInTheDocument();
      expect(screen.getByText('Practice Consistent Hashing')).toBeInTheDocument();
    });
  });
});
