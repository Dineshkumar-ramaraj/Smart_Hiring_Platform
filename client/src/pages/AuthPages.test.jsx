import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App.jsx';
import { authApi } from '../api/authApi.js';
import { analyticsApi } from '../api/analyticsApi.js';

describe('Auth Forms & Protected Dashboard (Phase 2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authApi, 'getMe').mockRejectedValue(new Error('Unauthenticated'));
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
  });

  it('validates login inputs before calling API and navigates on success', async () => {
    window.history.pushState({}, '', '/login');
    const loginSpy = vi.spyOn(authApi, 'login').mockResolvedValue({
      success: true,
      data: {
        user: {
          id: 'u1',
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          profile: { experienceLevel: 'ADVANCED' },
          subscription: { plan: 'FREE', aiCreditsRemaining: 50 },
        },
      },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    });

    // Submit empty form -> client-side Zod error
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    await waitFor(() => {
      expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
    });
    expect(loginSpy).not.toHaveBeenCalled();

    // Fill valid credentials
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'ada@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'Password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(
      () => {
        expect(loginSpy).toHaveBeenCalledWith({
          email: 'ada@example.com',
          password: 'Password123',
        });
        expect(screen.getByText(/Welcome back, Ada Lovelace/i)).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  });

  it('validates register confirmPassword mismatch', async () => {
    window.history.pushState({}, '', '/register');
    const registerSpy = vi.spyOn(authApi, 'register');

    render(<App />);

    await waitFor(() => {
      expect(screen.getByLabelText('Full name')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Ada Lovelace' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'ada@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'Password123' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'Mismatch123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    await waitFor(() => {
      expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    });
    expect(registerSpy).not.toHaveBeenCalled();
  });

  it('hides raw 5xx/Prisma errors on LoginPage and shows a friendly message', async () => {
    window.history.pushState({}, '', '/login');
    vi.spyOn(authApi, 'login').mockRejectedValue({
      response: {
        status: 500,
        data: {
          message:
            'Invalid `prisma.user.findUnique()` invocation: The table `public.User` does not exist',
        },
      },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'ada@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'Password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(
        screen.getAllByText(/Unable to sign in right now\. Please try again in a moment\./i).length
      ).toBeGreaterThan(0);
    });
    expect(screen.queryByText(/prisma/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/public\.User/i)).not.toBeInTheDocument();
  });
});
