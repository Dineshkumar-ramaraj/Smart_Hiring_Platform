import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CreateInterviewPage from './CreateInterviewPage.jsx';
import InterviewsListPage from './InterviewsListPage.jsx';
import LiveInterviewPage from './LiveInterviewPage.jsx';
import { interviewApi } from '../api/interviewApi.js';

describe('Interview Pages (Phase 5)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps completed and active interview actions available in the interview list', async () => {
    vi.spyOn(interviewApi, 'list').mockResolvedValue({
      data: {
        items: [
          {
            id: 'int-completed',
            title: 'System Design Interview',
            status: 'COMPLETED',
            jobRole: 'System Design Engineer',
            interviewType: 'System Design',
            difficulty: 'INTERMEDIATE',
            currentQuestionOrder: 1,
            totalQuestions: 5,
            overallScore: 0,
          },
          {
            id: 'int-active',
            title: 'Frontend Interview',
            status: 'IN_PROGRESS',
            jobRole: 'Frontend Developer',
            interviewType: 'Technical',
            difficulty: 'INTERMEDIATE',
            currentQuestionOrder: 3,
            totalQuestions: 5,
            overallScore: null,
          },
        ],
      },
    });

    render(
      <MemoryRouter initialEntries={['/interviews']}>
        <Routes>
          <Route path="/interviews" element={<InterviewsListPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('System Design Interview')).toBeInTheDocument();
    expect(screen.getByText('Frontend Interview')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Report' })).toHaveAttribute('href', '/interviews/int-completed/report');
    expect(screen.getByRole('link', { name: 'Review' })).toHaveAttribute('href', '/interviews/int-completed');
    expect(screen.getByRole('link', { name: 'Lobby' })).toHaveAttribute('href', '/interviews/int-active/lobby');
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', '/interviews/int-active');
    expect(screen.getByText('0%')).toBeInTheDocument();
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

  it('saves answers without showing evaluation until the interview is complete', async () => {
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

    const questions = [
      {
        id: 'q1',
        order: 1,
        category: 'API Design',
        difficulty: 'INTERMEDIATE',
        question: 'How do you handle API rate limiting?',
      },
      {
        id: 'q2',
        order: 2,
        category: 'API Design',
        difficulty: 'INTERMEDIATE',
        question: 'How do you handle API retries?',
      },
    ];
    let questionIndex = 0;
    vi.spyOn(interviewApi, 'streamNextQuestion').mockImplementation(async (_id, { onToken, onComplete }) => {
      const question = questions[questionIndex++];
      onToken(question.question);
      onComplete({ question });
    });

    vi.spyOn(interviewApi, 'submitAnswer').mockImplementation(async (_id, { questionId, answerText }) => ({
      data: {
        answer: { id: `a-${questionId}`, answerText },
        evaluation: {
          overallScore: 91,
          dimensionScores: { technical_accuracy: 92 },
          strengths: ['Strong explanation'],
          weaknesses: [],
          missingConcepts: [],
          improvedAnswer: 'Add a concrete example.',
        },
      },
    }));
    const finishSpy = vi.spyOn(interviewApi, 'finish').mockResolvedValue({
      data: {
        interview: {
          id: 'int-1',
          status: 'COMPLETED',
          overallScore: 91,
          report: { id: 'report-1' },
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/interviews/int-1']}>
        <Routes>
          <Route path="/interviews/:id" element={<LiveInterviewPage />} />
          <Route path="/interviews/:id/report" element={<div>Final Performance Report</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('How do you handle API rate limiting?')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your Answer'), {
      target: { value: 'I use a Redis-backed token bucket algorithm.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Answer' }));

    expect(await screen.findByText('How do you handle API retries?')).toBeInTheDocument();
    expect(screen.queryByText('AI Answer Evaluation')).not.toBeInTheDocument();
    expect(finishSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Your Answer'), {
      target: { value: 'I retry with exponential backoff and jitter.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Answer' }));

    expect(await screen.findByText('Final Performance Report')).toBeInTheDocument();
    expect(finishSpy).toHaveBeenCalledOnce();
  });

  it('shows the whiteboard workspace for system design interviews', async () => {
    vi.spyOn(interviewApi, 'getById').mockResolvedValue({
      data: {
        interview: {
          id: 'int-sd',
          title: 'System Design Round',
          jobRole: 'System Design Engineer',
          interviewType: 'System Design',
          interviewMode: 'VOICE',
          difficulty: 'INTERMEDIATE',
          totalQuestions: 1,
          status: 'IN_PROGRESS',
          questions: [
            {
              id: 'q-sd',
              order: 1,
              category: 'Architecture',
              difficulty: 'INTERMEDIATE',
              question: 'Design a URL shortener.',
              answer: null,
            },
          ],
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/interviews/int-sd']}>
        <Routes>
          <Route path="/interviews/:id" element={<LiveInterviewPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('System Design Whiteboard')).toBeInTheDocument();
    expect(screen.getByText('Design a URL shortener.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'System design drawing canvas' })).toBeInTheDocument();
  });
});
