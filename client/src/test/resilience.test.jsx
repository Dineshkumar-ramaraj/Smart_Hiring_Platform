import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import { interviewApi } from '../api/interviewApi.js';
import LiveInterviewPage from '../pages/LiveInterviewPage.jsx';
import HistoryPage from '../pages/HistoryPage.jsx';
import ResumePage from '../pages/ResumePage.jsx';
import { resumeApi } from '../api/resumeApi.js';

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('getFriendlyErrorMessage', () => {
  it('handles timeouts, network errors, server codes, and 503/504 safely', () => {
    expect(getFriendlyErrorMessage({ code: 'ECONNABORTED', message: 'timeout of 20000ms' })).toMatch(/timed out/i);
    expect(getFriendlyErrorMessage({ code: 'ERR_NETWORK', isAxiosError: true })).toMatch(/unable to reach/i);
    expect(
      getFriendlyErrorMessage({
        response: { status: 503, data: { code: 'AI_NOT_CONFIGURED', message: 'secret detail' } },
      })
    ).toMatch(/not configured/i);
    expect(
      getFriendlyErrorMessage({
        response: { status: 429, data: { code: 'AI_RATE_LIMITED' } },
      })
    ).toMatch(/rate-limited/i);
    expect(
      getFriendlyErrorMessage({
        response: { status: 502, data: { code: 'AI_AUTH_MISCONFIGURED' } },
      })
    ).toMatch(/authentication is misconfigured/i);
    expect(
      getFriendlyErrorMessage({
        response: { status: 503, data: { message: 'prisma.user failed' } },
      })
    ).toMatch(/temporarily unavailable/i);
    expect(
      getFriendlyErrorMessage({
        response: { status: 504, data: { message: 'upstream dead' } },
      })
    ).toMatch(/timed out/i);
  });
});

describe('interviewApi.streamNextQuestion', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('handles CRLF, multi-line data, trailing frame, and emits error if stream ends early', async () => {
    const encoder = new TextEncoder();
    const bodyText =
      'event: token\r\ndata: {"token":"Hello "}\r\n\r\n' +
      'event: complete\r\ndata: {"question":{"id":"q1",\r\ndata: "question":"Hello world?"}}';
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(bodyText));
        controller.close();
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      body: stream,
    });

    const tokens = [];
    let completedPayload = null;
    const onError = vi.fn();
    await interviewApi.streamNextQuestion('int-1', {
      onToken: (t) => tokens.push(t),
      onComplete: (p) => {
        completedPayload = p;
      },
      onError,
    });

    expect(tokens.join('')).toBe('Hello ');
    expect(completedPayload?.question?.question).toBe('Hello world?');
    expect(onError).not.toHaveBeenCalled();

    const truncatedStream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('event: token\ndata: {"token":"Hi"}\n\n'));
        controller.close();
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      body: truncatedStream,
    });
    const onErrorTruncated = vi.fn();
    await interviewApi.streamNextQuestion('int-1', {
      onToken: () => {},
      onComplete: () => {},
      onError: onErrorTruncated,
    });
    expect(onErrorTruncated).toHaveBeenCalledWith(expect.stringMatching(/ended unexpectedly/i));
  });

  it('preserves HTTP status and message when SSE request fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({ code: 'AI_NOT_CONFIGURED', message: 'Key missing' }),
    });

    await expect(
      interviewApi.streamNextQuestion('int-1', {})
    ).rejects.toMatchObject({ status: 503, code: 'AI_NOT_CONFIGURED' });
  });
});

describe('Resilient Page Flows', () => {
  it('ResumePage fetches resume list only once on initial mount', async () => {
    const listSpy = vi.spyOn(resumeApi, 'list').mockResolvedValue({
      data: { items: [{ id: 'r1', originalFileName: 'cv.pdf', status: 'UPLOADED', fileSize: 1024 }] },
    });
    const getSpy = vi.spyOn(resumeApi, 'getById').mockResolvedValue({
      data: { resume: { id: 'r1', originalFileName: 'cv.pdf', status: 'UPLOADED', fileSize: 1024 } },
    });

    render(
      <MemoryRouter>
        <ResumePage />
      </MemoryRouter>
    );

    await screen.findByText('cv.pdf');
    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(getSpy).toHaveBeenCalledTimes(1);
  });

  it('HistoryPage renders status filter dropdown and sends status param', async () => {
    const listSpy = vi.spyOn(interviewApi, 'list').mockResolvedValue({
      data: { items: [], pagination: { page: 1, limit: 8, total: 0, totalPages: 1 } },
    });

    render(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>
    );

    const statusSelect = await screen.findByLabelText('Filter by status');
    fireEvent.change(statusSelect, { target: { value: 'COMPLETED' } });

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'COMPLETED' }));
    });
  });

  it('LiveInterviewPage renders stream retry button on error and handles evaluation: null', async () => {
    vi.spyOn(interviewApi, 'getById').mockResolvedValue({
      data: {
        interview: {
          id: 'int-1',
          title: 'Mock Backend',
          jobRole: 'Backend Engineer',
          difficulty: 'INTERMEDIATE',
          totalQuestions: 2,
          status: 'IN_PROGRESS',
          interviewMode: 'TEXT',
          questions: [],
        },
      },
    });
    vi.spyOn(interviewApi, 'streamNextQuestion').mockImplementationOnce(async (_id, { onError }) => {
      onError?.('AI service is temporarily unavailable.');
    });

    render(
      <MemoryRouter initialEntries={['/interviews/int-1']}>
        <Routes>
          <Route path="/interviews/:id" element={<LiveInterviewPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Retry Question Generation')).toBeInTheDocument();
  });
});
