import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppThemeProvider } from '../theme/ThemeContext.jsx';
import ThemeToggleButton from '../components/common/ThemeToggleButton.jsx';
import PreflightWizard from '../components/studio/PreflightWizard.jsx';
import StudioCallDock from '../components/studio/StudioCallDock.jsx';
import { useProctoring } from '../hooks/useProctoring.js';

function makeMockMedia() {
  return {
    supported: true,
    cameras: [{ deviceId: 'cam-1', label: 'HD Webcam' }],
    microphones: [{ deviceId: 'mic-1', label: 'Array Mic' }],
    speakers: [{ deviceId: 'spk-1', label: 'System Speaker' }],
    selectedCameraId: 'cam-1',
    selectedMicId: 'mic-1',
    selectedSpeakerId: 'spk-1',
    setSelectedCameraId: vi.fn(),
    setSelectedMicId: vi.fn(),
    setSelectedSpeakerId: vi.fn(),
    stream: null,
    cameraEnabled: true,
    micEnabled: true,
    micLevel: 24,
    mediaError: null,
    hasPermission: true,
    startMedia: vi.fn().mockResolvedValue(null),
    requestCamera: vi.fn().mockResolvedValue({ getTracks: () => [] }),
    requestMic: vi.fn().mockResolvedValue({ getTracks: () => [] }),
    stopStream: vi.fn(),
    toggleCamera: vi.fn(),
    toggleMic: vi.fn(),
    testSpeakerChime: vi.fn().mockReturnValue(true),
  };
}

describe('Studio Pre-flight & Theme Components', () => {
  it('walks through instructions, device checks, and joining', async () => {
    const onJoin = vi.fn();
    let speechTestAttempt = 0;
    const speechRecognition = {
      supported: true,
      listening: false,
      startListening: vi.fn((onTranscript) => {
        speechTestAttempt += 1;
        onTranscript(
          speechTestAttempt === 1
            ? 'The microphone is enabled.'
            : 'My microphone is working correctly.'
        );
      }),
      stopListening: vi.fn(),
    };
    render(
      <AppThemeProvider>
        <PreflightWizard
          interview={{ title: 'DSA Round', interviewType: 'DSA Interview', jobRole: 'SDE', duration: 25 }}
          media={makeMockMedia()}
          pingInfo={{ pingMs: 92, quality: 'Strong' }}
          speechSupported
          speechRecognition={speechRecognition}
          onJoin={onJoin}
        />
      </AppThemeProvider>
    );

    expect(screen.getByText('Interview Instructions')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: /Continue to Device Check/i }));
    await waitFor(() => {
      expect(screen.getByText('Do you see yourself?')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Yes, Next/i })).not.toBeDisabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Yes, Next/i }));
    expect(screen.getByText('Microphone Check')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next: Speaker Check/i })).toBeDisabled();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Start Microphone Test/i })).not.toBeDisabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Start Microphone Test/i }));
    expect(screen.getByRole('button', { name: /Next: Speaker Check/i })).toBeDisabled();
    expect(screen.getByText(/Please say “my microphone is working correctly”/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start Microphone Test/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Next: Speaker Check/i })).not.toBeDisabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Next: Speaker Check/i }));
    expect(screen.getByText('Speaker Check')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Play Test Sound/i }));
    fireEvent.click(screen.getByRole('button', { name: /Yes, I Heard the Sound/i }));
    fireEvent.click(screen.getByRole('button', { name: /Finish Check/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(/You're all set for the AI interview/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Camera Allowed|Microphone Allowed/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Join Interview' }));
    expect(onJoin).toHaveBeenCalledTimes(1);
  });

  it('counts hidden-tab switches and reports each violation once', () => {
    let hidden = false;
    const previousDescriptor = Object.getOwnPropertyDescriptor(document, 'hidden');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    const onViolation = vi.fn();

    function ProctorHarness() {
      const { tabSwitches } = useProctoring({ active: true, onViolation });
      return <span>{tabSwitches}</span>;
    }

    const { unmount } = render(<ProctorHarness />);
    act(() => {
      for (let count = 1; count <= 4; count += 1) {
        hidden = true;
        document.dispatchEvent(new Event('visibilitychange'));
        hidden = false;
        document.dispatchEvent(new Event('visibilitychange'));
      }
    });

    expect(onViolation.mock.calls.map(([event]) => event.count)).toEqual([1, 2, 3, 4]);
    expect(screen.getByText('4')).toBeInTheDocument();
    unmount();
    if (previousDescriptor) {
      Object.defineProperty(document, 'hidden', previousDescriptor);
    } else {
      delete document.hidden;
    }
  });

  it('StudioCallDock triggers mic, camera, transcript, settings, and end call handlers', () => {
    const handlers = {
      onToggleMic: vi.fn(),
      onToggleCamera: vi.fn(),
      onToggleChat: vi.fn(),
      onOpenSettings: vi.fn(),
      onToggleFullscreen: vi.fn(),
      onEndCall: vi.fn(),
    };

    render(
      <AppThemeProvider>
        <StudioCallDock {...handlers} />
      </AppThemeProvider>
    );

    fireEvent.click(screen.getByLabelText('Toggle microphone'));
    fireEvent.click(screen.getByLabelText('Toggle camera'));
    fireEvent.click(screen.getByLabelText('Toggle transcript'));
    fireEvent.click(screen.getByLabelText('Device settings'));
    fireEvent.click(screen.getByLabelText('End interview'));

    expect(handlers.onToggleMic).toHaveBeenCalledTimes(1);
    expect(handlers.onToggleCamera).toHaveBeenCalledTimes(1);
    expect(handlers.onToggleChat).toHaveBeenCalledTimes(1);
    expect(handlers.onOpenSettings).toHaveBeenCalledTimes(1);
    expect(handlers.onEndCall).toHaveBeenCalledTimes(1);
  });

  it('ThemeToggleButton toggles document data-theme between dark and light', () => {
    render(
      <AppThemeProvider>
        <ThemeToggleButton />
      </AppThemeProvider>
    );

    const initial = document.documentElement.dataset.theme;
    const btn = screen.getByRole('button');
    fireEvent.click(btn);
    expect(document.documentElement.dataset.theme).not.toBe(initial);
  });
});
