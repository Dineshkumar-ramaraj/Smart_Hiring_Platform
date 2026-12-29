import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CreateInterviewPage from './CreateInterviewPage.jsx';
import LiveInterviewPage from './LiveInterviewPage.jsx';
import { interviewApi } from '../api/interviewApi.js';

describe('Interview Pages (Phase 5)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('starts a preset interview profile directly', async () => {
    const createSpy = vi.spyOn(interviewApi, 'create').mockResolvedValue({
      data: { interview: { id: 'int-1' } },
    });
    const startSpy = vi.spyOn(interviewApi, 'start').mockResolvedValue({
      data: { interview: { id: 'int-1', status: 'IN_PROGRESS' } },
    });

    render(
      <MemoryRouter initialEntries={['/interviews/create']}>
        <Routes>
          <Route path="/interviews/create" element={<CreateInterviewPage />} />
          <Route path="/interviews/:id/lobby" element={<div>Live Session Screen</div>} />
          <Route path="/interviews/:id" element={<div>Live Session Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Choose AI Interview Profile')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Start Interview/i })[0]);
    expect(screen.getByText(/Welcome back, Dineshkumar!/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start Interview/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          jobRole: 'Frontend Developer',
          technologies: ['JavaScript', 'React', 'HTML', 'CSS'],
        })
      );
      expect(startSpy).toHaveBeenCalledWith('int-1');
      expect(screen.getByText('Live Session Screen')).toBeInTheDocument();
    });
  });

  it('streams question and displays evaluation after submitting an answer', async () => {
    vi.spyOn(interviewApi, 'getById').mockResolvedValue({
      data: {
        interview: {
          id: 'int-1',
          title: 'Backend Mock',
          jobRole: 'Backend Developer',
          difficulty: 'INTERMEDIATE',
          totalQuestions: 2,
          status: 'IN_PROGRESS',
          questions: [],
        },
      },
    });

    vi.spyOn(interviewApi, 'streamNextQuestion').mockImplementation(
      async (_id, { onToken, onComplete }) => {
        onToken('How do you handle API rate limiting?');
        onComplete({
          question: {
            id: 'q1',
            order: 1,
            category: 'API Design',
            difficulty: 'INTERMEDIATE',
            isFollowUp: false,
            question: 'How do you handle API rate limiting?',
          },
        });
      }
    );

    vi.spyOn(interviewApi, 'submitAnswer').mockResolvedValue({
      data: {
        answer: { id: 'a1', answerText: 'Token bucket with Redis' },
        evaluation: {
          overallScore: 91,
          dimensionScores: { technical_accuracy: 92 },
          strengths: ['Strong token bucket explanation'],
          weaknesses: [],
          missingConcepts: [],
          improvedAnswer: 'Use Redis-backed token bucket rate limiting.',
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/interviews/int-1']}>
        <Routes>
          <Route path="/interviews/:id" element={<LiveInterviewPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('How do you handle API rate limiting?')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Your Answer'), {
      target: { value: 'I use a Redis-backed token bucket algorithm per IP and user.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Answer' }));

    await waitFor(() => {
      expect(screen.getByText('AI Answer Evaluation')).toBeInTheDocument();
      expect(screen.getByText('91 / 100')).toBeInTheDocument();
      expect(screen.getByText('Strong token bucket explanation')).toBeInTheDocument();
    });
  });
});
