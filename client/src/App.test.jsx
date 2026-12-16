import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App.jsx';
import * as healthApi from './api/healthApi.js';
import { authApi } from './api/authApi.js';

vi.spyOn(healthApi, 'fetchHealthStatus').mockResolvedValue({
  success: true,
  data: {
    status: 'ok',
    databases: {
      postgres: { status: 'up' },
      mongo: { status: 'up' },
    },
    aiService: { status: 'up' },
  },
});

describe('App Phase 2 Auth & Routing', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
    vi.spyOn(authApi, 'getMe').mockRejectedValue(new Error('Unauthenticated'));
  });

  it('renders landing page with Sign In / Get Started and mocked service health badges', async () => {
    render(<App />);

    expect(screen.getByText('AI Mock Practice')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Sign In')).toBeInTheDocument();
      expect(screen.getByText(/PostgreSQL:/i)).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated users from /dashboard to /login', async () => {
    window.history.pushState({}, '', '/dashboard');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Sign in to your account')).toBeInTheDocument();
    });
  });
});
