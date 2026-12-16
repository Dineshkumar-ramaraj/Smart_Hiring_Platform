import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import VoiceControls from './VoiceControls.jsx';
import LiveInterviewPage from '../../pages/LiveInterviewPage.jsx';
import { interviewApi } from '../../api/interviewApi.js';

describe('Voice Interview Controls & Non-Auto-Submit (Phase 6)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
  });

  it('shows graceful text fallback when Web Speech API is unsupported', () => {
    render(
      <VoiceControls
        questionText="What is a closure?"
        speechSynthesis={{
          supported: false,
          speaking: false,
          paused: false,
          speak: vi.fn(),
          pause: vi.fn(),
          resume: vi.fn(),
          stop: vi.fn(),
        }}
        speechRecognition={{
          supported: false,
          listening: false,
          interimTranscript: '',
          error: null,
          startListening: vi.fn(),
          stopListening: vi.fn(),
        }}
        onTranscriptFinalized={vi.fn()}
      />
    );

    expect(
      screen.getByText(/Audio playback is unavailable in this browser/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Voice dictation unsupported — type answer below/i)
    ).toBeInTheDocument();
  });

  it('supports play, pause, resume, and stop controls', () => {
    const speak = vi.fn();
    const pause = vi.fn();
    const resume = vi.fn();
    const stop = vi.fn();

    const { rerender } = render(
      <VoiceControls
        questionText="Explain event loops."
        speechSynthesis={{ supported: true, speaking: false, paused: false, speak, pause, resume, stop }}
        speechRecognition={{ supported: false, listening: false, interimTranscript: '', error: null }}
        onTranscriptFinalized={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Play Question' }));
    expect(speak).toHaveBeenCalledWith('Explain event loops.');

    rerender(
      <VoiceControls
        questionText="Explain event loops."
        speechSynthesis={{ supported: true, speaking: true, paused: false, speak, pause, resume, stop }}
        speechRecognition={{ supported: false, listening: false, interimTranscript: '', error: null }}
        onTranscriptFinalized={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Pause Playback' }));
    expect(pause).toHaveBeenCalled();

    rerender(
      <VoiceControls
        questionText="Explain event loops."
        speechSynthesis={{ supported: true, speaking: true, paused: true, speak, pause, resume, stop }}
        speechRecognition={{ supported: false, listening: false, interimTranscript: '', error: null }}
        onTranscriptFinalized={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Resume Playback' }));
    expect(resume).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Stop Playback' }));
    expect(stop).toHaveBeenCalled();
  });

  it('populates editable answer from SpeechRecognition without auto-submitting and handles mic errors', async () => {
    let activeRecognition;
    window.SpeechRecognition = class MockSpeechRecognition {
      constructor() {
        activeRecognition = this;
        this.continuous = false;
        this.interimResults = false;
      }
      start() {
        this.onstart?.();
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    };

    vi.spyOn(interviewApi, 'getById').mockResolvedValue({
      data: {
        interview: {
          id: 'int-v1',
          title: 'Voice Interview',
          jobRole: 'Frontend Developer',
          difficulty: 'INTERMEDIATE',
          interviewMode: 'MIXED',
          totalQuestions: 2,
          status: 'IN_PROGRESS',
          questions: [
            {
              id: 'q1',
              order: 1,
              category: 'React',
              difficulty: 'INTERMEDIATE',
              question: 'Explain React reconciliation.',
              answer: null,
            },
          ],
        },
      },
    });

    const submitSpy = vi.spyOn(interviewApi, 'submitAnswer').mockResolvedValue({
      data: {
        answer: { id: 'a1' },
        evaluation: {
          overallScore: 88,
          dimensionScores: { clarity: 90 },
          strengths: ['Clear virtual DOM explanation'],
          weaknesses: [],
          missingConcepts: [],
          improvedAnswer: 'React reconciles virtual DOM trees via fiber diffing.',
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/interviews/int-v1']}>
        <Routes>
          <Route path="/interviews/:id" element={<LiveInterviewPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Explain React reconciliation.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Speak Answer' }));

    act(() => {
      activeRecognition.onresult({
        resultIndex: 0,
        results: [
          Object.assign([{ transcript: 'React compares virtual DOM fibers' }], { isFinal: true }),
        ],
      });
    });

    // Recognized speech populates editable textarea and does NOT auto-submit
    expect(screen.getByLabelText('Your Answer')).toHaveValue('React compares virtual DOM fibers');
    expect(submitSpy).not.toHaveBeenCalled();

    // Simulate mic permission error recovery notice
    act(() => {
      activeRecognition.onerror({ error: 'not-allowed' });
    });
    expect(screen.getByText(/Microphone permission was denied/i)).toBeInTheDocument();

    // User edits recognized text and explicitly submits
    fireEvent.change(screen.getByLabelText('Your Answer'), {
      target: { value: 'React compares virtual DOM fibers using keys.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Answer' }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith('int-v1', {
        questionId: 'q1',
        answerText: 'React compares virtual DOM fibers using keys.',
        answerMode: 'VOICE',
      });
    });
  });
});
