import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App.jsx';
import * as healthApi from './api/healthApi.js';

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

describe('App Phase 1 Foundation', () => {
  it('renders landing page and displays mocked service health badges', async () => {
    render(<App />);

    expect(screen.getByText('AI Mock Practice')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/PostgreSQL:/i)).toBeInTheDocument();
      expect(screen.getByText(/FastAPI AI:/i)).toBeInTheDocument();
    });
  });
});
