import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import InterviewReportPage from './InterviewReportPage.jsx';
import HistoryPage from './HistoryPage.jsx';
import { interviewApi } from '../api/interviewApi.js';

describe('Report & History Pages (Phase 8)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders InterviewReportPage with category scores, evaluations, and learning roadmap', async () => {
    vi.spyOn(interviewApi, 'getReport').mockResolvedValue({
      data: {
        interview: {
          id: 'int-1',
          title: 'Backend Screening',
          jobRole: 'Backend Developer',
          interviewType: 'Backend Developer',
          difficulty: 'INTERMEDIATE',
          questions: [
            {
              id: 'q1',
              order: 1,
              question: 'Explain PostgreSQL MVCC.',
              answer: {
                answerText: 'MVCC uses row versions for snapshot isolation.',
                evaluation: { overallScore: 88, improvedAnswer: 'Mention vacuuming.' },
              },
            },
          ],
        },
        report: {
          overallScore: 88,
          categoryScores: { technical: 90, communication: 86, problem_solving: 85, coding: 80 },
          strengths: ['Clear MVCC summary'],
          weaknesses: ['Discuss vacuum overhead'],
          missingConcepts: ['Autovacuum'],
          recommendations: [
            { title: 'Study Autovacuum', description: 'Review tuple cleanup', priority: 'HIGH' },
          ],
          recommendedTopics: ['PostgreSQL Internals'],
          learningRoadmap: [
            {
              phase: 'Week 1',
              timeframe: '5 days',
              focus_areas: ['MVCC'],
              action_items: ['Run EXPLAIN ANALYZE labs'],
            },
          ],
          summary: 'Strong backend interview performance.',
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/interviews/int-1/report']}>
        <Routes>
          <Route path="/interviews/:id/report" element={<InterviewReportPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Backend Screening')).toBeInTheDocument();
      expect(screen.getByText('Strong backend interview performance.')).toBeInTheDocument();
      expect(screen.getByText('Clear MVCC summary')).toBeInTheDocument();
      expect(screen.getByText('Study Autovacuum')).toBeInTheDocument();
      expect(screen.getByText('PostgreSQL Internals')).toBeInTheDocument();
    });
  });

  it('renders HistoryPage and triggers filtered search queries', async () => {
    const listSpy = vi.spyOn(interviewApi, 'list').mockResolvedValue({
      data: {
        items: [
          {
            id: 'int-1',
            title: 'Full Stack Mock',
            jobRole: 'Full Stack Developer',
            interviewType: 'Full Stack Developer',
            difficulty: 'INTERMEDIATE',
            status: 'COMPLETED',
            overallScore: 84,
            createdAt: '2026-12-12T10:00:00Z',
          },
        ],
        pagination: { page: 1, limit: 8, total: 1, totalPages: 1 },
      },
    });

    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Full Stack Mock')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /View Report/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Filter by difficulty'), {
      target: { value: 'ADVANCED' },
    });

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({ difficulty: 'ADVANCED', page: 1, limit: 8 })
      );
    });
  });
});
