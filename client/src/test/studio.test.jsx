import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AppThemeProvider } from '../theme/ThemeContext.jsx';
import ThemeToggleButton from '../components/common/ThemeToggleButton.jsx';
import PreflightWizard from '../components/studio/PreflightWizard.jsx';
import StudioCallDock from '../components/studio/StudioCallDock.jsx';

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
    stopStream: vi.fn(),
    toggleCamera: vi.fn(),
    toggleMic: vi.fn(),
    testSpeakerChime: vi.fn().mockReturnValue(true),
  };
}

describe('Studio Pre-flight & Theme Components', () => {
  it('opens the green-room lobby directly and allows joining', () => {
    const onJoin = vi.fn();
    render(
      <AppThemeProvider>
        <PreflightWizard
          interview={{ title: 'DSA Round', interviewType: 'DSA Interview', jobRole: 'SDE', duration: 25 }}
          media={makeMockMedia()}
          pingInfo={{ pingMs: 92, quality: 'Strong' }}
          speechSupported
          onJoin={onJoin}
        />
      </AppThemeProvider>
    );

    expect(screen.getByText(/You're all set for the AI interview/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Join Interview' }));
    expect(onJoin).toHaveBeenCalledTimes(1);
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
