import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputLabel from '@mui/material/InputLabel';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import Typography from '@mui/material/Typography';
import {
  CheckCircle2,
  Mic,
  MicOff,
  MonitorCheck,
  Volume2,
  XCircle,
} from 'lucide-react';
import VideoTile from './VideoTile.jsx';

const DEVICE_STEPS = ['Set Camera', 'Set Input Device', 'Set Output Device'];

export default function PreflightWizard({
  interview,
  aiPersona = { name: 'Rohan Kulkarni', role: 'AI Technical Interviewer', initials: 'RK' },
  media,
  pingInfo,
  speechSupported = false,
  speechRecognition,
  onJoin,
  onExit,
}) {
  const [stage, setStage] = useState('instructions'); // instructions | compatibility | devices | summary | lobby
  const [agreed, setAgreed] = useState(true);
  const [deviceStep, setDeviceStep] = useState(0);
  const [speakerTested, setSpeakerTested] = useState(false);
  const [cameraPermissionState, setCameraPermissionState] = useState('idle');
  const [micPermissionState, setMicPermissionState] = useState('idle');
  const [cameraConfirmed, setCameraConfirmed] = useState(false);
  const [micPhrase, setMicPhrase] = useState('');
  const [micPhrasePassed, setMicPhrasePassed] = useState(false);
  const [speakerConfirmed, setSpeakerConfirmed] = useState(false);
  const cameraRequestedRef = useRef(false);
  const micRequestedRef = useRef(false);
  const micTranscriptRef = useRef('');

  const isTimed = Boolean(interview?.duration);

  useEffect(() => {
    if (typeof media.enumerate === 'function') media.enumerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stage !== 'devices') return;
    if (
      deviceStep === 0 &&
      cameraPermissionState === 'idle' &&
      !cameraRequestedRef.current
    ) {
      cameraRequestedRef.current = true;
      setCameraPermissionState('requesting');
      media.requestCamera?.(media.selectedCameraId || undefined).then((stream) => {
        setCameraPermissionState(stream ? 'allowed' : 'denied');
      });
    }
    if (
      deviceStep === 1 &&
      micPermissionState === 'idle' &&
      !micRequestedRef.current
    ) {
      micRequestedRef.current = true;
      setMicPermissionState('requesting');
      media.requestMic?.(media.selectedMicId || undefined).then((stream) => {
        setMicPermissionState(stream ? 'allowed' : 'denied');
      });
    }
    // Permission prompts must be triggered separately, never in one combined request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, deviceStep]);

  const compatibilityReady =
    media.supported &&
    pingInfo?.quality !== 'Offline';
  const devicesReady =
    cameraPermissionState === 'allowed' &&
    cameraConfirmed &&
    micPermissionState === 'allowed' &&
    media.micEnabled &&
    micPhrasePassed &&
    speakerTested &&
    speakerConfirmed;

  const compatChecks = [
    {
      label: 'Browser Media API (Camera & Microphone)',
      ok: media.supported,
      hint: media.supported ? 'Supported' : 'Not available — text mode fallback ready',
    },
    {
      label: 'Speech Synthesis (AI Interviewer Voice)',
      ok: typeof window !== 'undefined' && 'speechSynthesis' in window,
      hint: typeof window !== 'undefined' && 'speechSynthesis' in window ? 'Available' : 'Text display active',
    },
    {
      label: 'Speech Recognition (Voice Dictation)',
      ok: speechSupported,
      hint: speechSupported ? 'Available' : 'You can type answers in chat/editor',
    },
    {
      label: 'Backend Connection & Latency',
      ok: pingInfo?.quality !== 'Offline',
      hint:
        pingInfo?.pingMs !== null
          ? `${pingInfo.quality} (${pingInfo.pingMs} ms)`
          : pingInfo?.quality || 'Checking...',
    },
  ];

  function handleMicrophoneTest() {
    if (!speechRecognition?.supported || micPermissionState !== 'allowed' || !media.micEnabled) return;
    micTranscriptRef.current = '';
    setMicPhrase('');
    setMicPhrasePassed(false);
    speechRecognition.startListening((transcript) => {
      micTranscriptRef.current = `${micTranscriptRef.current} ${transcript}`.trim();
      const heardPhrase = micTranscriptRef.current;
      const normalized = heardPhrase.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
      const phrasePassed = normalized.includes('my microphone is working correctly');
      setMicPhrase(heardPhrase);
      setMicPhrasePassed(phrasePassed);
      if (phrasePassed) speechRecognition.stopListening();
    });
  }

  // Instructions Screen (Screenshot 4)
  if (stage === 'instructions') {
    return (
      <Box
        sx={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '320px 1fr' },
          minHeight: 'calc(100vh - 57px)',
        }}
      >
        <Box
          sx={{
            bgcolor: 'background.paper',
            borderRight: { md: 1 },
            borderBottom: { xs: 1, md: 0 },
            borderColor: 'divider',
            p: { xs: 3, md: 4 },
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <Box sx={{ mt: { md: 8 } }}>
            <Typography variant="h4" fontWeight={700} lineHeight={1.2}>
              Welcome to {interview?.interviewType || 'AI Mock Interview'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {interview?.title} · {interview?.jobRole}
            </Typography>

            <Stack direction="row" spacing={4} sx={{ mt: 4 }}>
              <Box>
                <Typography variant="caption" color="text.secondary" display="block">
                  Interview is
                </Typography>
                <Typography variant="subtitle1" fontWeight={700} color="success.main">
                  Active
                </Typography>
              </Box>
              {isTimed && (
                <Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Interview duration
                  </Typography>
                  <Typography variant="subtitle1" fontWeight={700}>
                    {interview.duration} mins
                  </Typography>
                </Box>
              )}
            </Stack>
          </Box>

          <Stack direction="row" spacing={2} sx={{ mt: 4 }}>
            <Button
              variant="text"
              size="small"
              onClick={() => setStage('compatibility')}
              startIcon={<MonitorCheck size={15} />}
              sx={{ px: 0 }}
            >
              Check System Compatibility
            </Button>
          </Stack>
        </Box>

        <Box sx={{ p: { xs: 3, md: 6 }, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 820 }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2.5 }}>
            Interview Instructions
          </Typography>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>
              Timed Environment
            </Typography>
            <Stack spacing={1.5} color="text.secondary">
              <Typography variant="body2">
                • This is a <strong>TIMED</strong> mock interview with adaptive AI evaluation.
              </Typography>
              <Typography variant="body2">
                • Keep track of the live timer displayed at the top of the studio room.
              </Typography>
              <Typography variant="body2">
                • Use voice or the interactive chat/editor to communicate with your AI interviewer ({aiPersona.name}).
              </Typography>
              <Typography variant="body2">
                • For coding rounds, the editor content is shared with the AI interviewer when you run tests or click &ldquo;Submit&rdquo;.
              </Typography>
              <Typography variant="body2">
                • Stay in the interview tab — tab switches are tracked for realistic proctoring practice.
              </Typography>
            </Stack>
          </Paper>

          <FormControlLabel
            sx={{ mt: 2.5 }}
            control={<Checkbox checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />}
            label={
              <Typography variant="body2" color="text.secondary">
                I have read the instructions and agree to follow them during this practice session.
              </Typography>
            }
          />

          <Stack direction="row" spacing={2} sx={{ mt: 2.5 }} flexWrap="wrap">
            <Button
              variant="contained"
              size="large"
              disabled={!agreed}
              onClick={() => setStage('compatibility')}
              sx={{ minWidth: 150 }}
            >
              Next
            </Button>
            {onExit && (
              <Button variant="text" size="large" onClick={onExit} sx={{ color: 'text.secondary' }}>
                Cancel
              </Button>
            )}
          </Stack>
        </Box>
      </Box>
    );
  }

  // Green Room / Ready Lobby (Screenshot 7)
  if (stage === 'lobby') {
    return (
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 3, md: 6 },
          minHeight: 'calc(100vh - 57px)',
        }}
      >
        <Box
          sx={{
            width: '100%',
            maxWidth: 1020,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1.35fr 1fr' },
            gap: { xs: 4, md: 6 },
            alignItems: 'center',
          }}
        >
          <Box>
            <VideoTile
              stream={media.stream}
              cameraEnabled={media.cameraEnabled}
              micEnabled={media.micEnabled}
              label="Preview"
              avatarText="Y"
              minHeight={330}
            />
            {media.mediaError && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                {media.mediaError}
              </Alert>
            )}
          </Box>

          <Stack spacing={3} alignItems="center" textAlign="center">
            <Typography variant="h5" fontWeight={700}>
              You&apos;re all set for the AI interview
            </Typography>
            <Stack spacing={1} alignItems="center">
              <Avatar
                sx={{
                  width: 68,
                  height: 68,
                  bgcolor: 'primary.main',
                  color: '#fff',
                  fontSize: '1.35rem',
                  fontWeight: 700,
                }}
              >
                {aiPersona.initials}
              </Avatar>
              <Typography variant="subtitle1" fontWeight={700}>
                {aiPersona.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {aiPersona.role}
              </Typography>
            </Stack>

            <Stack direction="row" spacing={1.5}>
              <Button
                variant="outlined"
                onClick={() => {
                  setDeviceStep(0);
                  setStage('devices');
                }}
                sx={{ borderColor: 'divider', color: 'text.primary' }}
              >
                Switch Devices
              </Button>
              <Button
                variant="contained"
                size="large"
                disabled={!devicesReady || !compatibilityReady}
                onClick={onJoin}
              >
                Join Interview
              </Button>
            </Stack>
          </Stack>
        </Box>
      </Box>
    );
  }

  // Compatibility / Devices / Summary Shell (Screenshots 3, 6, 8)
  const isCompat = stage === 'compatibility';
  return (
    <Box
      sx={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '300px 1fr' },
        minHeight: 'calc(100vh - 57px)',
      }}
    >
      <Box
        sx={{
          bgcolor: 'background.paper',
          borderRight: { md: 1 },
          borderBottom: { xs: 1, md: 0 },
          borderColor: 'divider',
          p: { xs: 3, md: 4 },
        }}
      >
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Finish all the requirements to start
        </Typography>
        <Stack spacing={2.5}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            {isCompat ? (
              <Chip label="1" size="small" color="primary" />
            ) : (
              <CheckCircle2 size={22} color="#10b981" />
            )}
            <Typography variant="body2" fontWeight={isCompat ? 700 : 500}>
              System Compatibility Check
            </Typography>
          </Stack>

          <Divider orientation="vertical" flexItem sx={{ ml: 1.5, height: 18, width: 1 }} />

          <Stack direction="row" spacing={1.5} alignItems="center">
            {stage === 'summary' ? (
              <CheckCircle2 size={22} color="#10b981" />
            ) : (
              <Chip
                label="2"
                size="small"
                color={!isCompat ? 'primary' : 'default'}
                variant={!isCompat ? 'filled' : 'outlined'}
              />
            )}
            <Typography variant="body2" fontWeight={!isCompat ? 700 : 500} color={isCompat ? 'text.secondary' : 'text.primary'}>
              I/O Devices Check
            </Typography>
          </Stack>
        </Stack>
      </Box>

      <Box sx={{ p: { xs: 3, md: 5 }, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {isCompat && (
          <Paper variant="outlined" sx={{ width: '100%', maxWidth: 680, p: 4, borderRadius: 3 }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 0.5 }}>
              System Compatibility Check
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Verifying your browser supports live audio, video, and low-latency streaming.
            </Typography>
            <Stack spacing={2}>
              {compatChecks.map((item) => (
                <Paper
                  key={item.label}
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography variant="body2" fontWeight={600}>
                      {item.label}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {item.hint}
                    </Typography>
                  </Box>
                  {item.ok ? (
                    <CheckCircle2 size={20} color="#10b981" />
                  ) : (
                    <XCircle size={20} color="#f59e0b" />
                  )}
                </Paper>
              ))}
            </Stack>
            <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 3 }}>
              <Button variant="text" onClick={() => setStage('instructions')} sx={{ color: 'text.secondary' }}>
                Back
              </Button>
              <Button
                variant="contained"
                disabled={!compatibilityReady}
                onClick={() => {
                  setDeviceStep(0);
                  setStage('devices');
                }}
              >
                Continue to Device Check
              </Button>
              {!compatibilityReady && (
                <Typography variant="caption" color="error">
                  Resolve the compatibility checks before continuing.
                </Typography>
              )}
            </Stack>
          </Paper>
        )}

        {stage === 'devices' && (
          <Box sx={{ width: '100%', maxWidth: 700 }}>
            <Stepper activeStep={deviceStep} sx={{ mb: 4 }}>
              {DEVICE_STEPS.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>

            <Paper variant="outlined" sx={{ p: { xs: 2.5, md: 3.5 }, borderRadius: 3 }}>
              {deviceStep === 0 && (
                <Stack spacing={2.5}>
                  <VideoTile
                    stream={media.stream}
                    cameraEnabled={media.cameraEnabled}
                    micEnabled={media.micEnabled}
                    label="Camera Preview"
                    avatarText="Y"
                    minHeight={290}
                  />
                  {media.mediaError && <Alert severity="warning">{media.mediaError}</Alert>}
                  <Typography variant="subtitle1" fontWeight={700}>
                    Do you see yourself?
                  </Typography>
                  <FormControl size="small" fullWidth>
                    <InputLabel>Select Camera</InputLabel>
                    <Select
                      label="Select Camera"
                      value={media.selectedCameraId || ''}
                      onChange={(e) => {
                        media.setSelectedCameraId(e.target.value);
                        setCameraConfirmed(false);
                        setCameraPermissionState('requesting');
                        media.requestCamera?.(e.target.value).then((stream) => {
                          setCameraPermissionState(stream ? 'allowed' : 'denied');
                        });
                      }}
                    >
                      {media.cameras.length === 0 && <MenuItem value="">Default Camera</MenuItem>}
                      {media.cameras.map((d, idx) => (
                        <MenuItem key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Camera ${idx + 1}`}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <Stack direction="row" spacing={1.5} justifyContent="flex-end">
                    <Button
                      variant="contained"
                      disabled={
                        cameraPermissionState !== 'allowed' ||
                        !media.cameraEnabled
                      }
                      onClick={() => {
                        setCameraConfirmed(true);
                        setDeviceStep(1);
                      }}
                    >
                      Yes, Next
                    </Button>
                  </Stack>
                </Stack>
              )}

              {deviceStep === 1 && (
                <Stack spacing={2.5}>
                  <Typography variant="h6" fontWeight={700}>
                    Microphone Check
                  </Typography>
                  <FormControl size="small" fullWidth>
                    <InputLabel>Input Device</InputLabel>
                    <Select
                      label="Input Device"
                      value={media.selectedMicId || ''}
                      onChange={(e) => {
                        media.setSelectedMicId(e.target.value);
                        setMicPhrase('');
                        setMicPhrasePassed(false);
                        micTranscriptRef.current = '';
                        setMicPermissionState('requesting');
                        media.requestMic?.(e.target.value).then((stream) => {
                          setMicPermissionState(stream ? 'allowed' : 'denied');
                        });
                      }}
                    >
                      {media.microphones.length === 0 && <MenuItem value="">Default Microphone</MenuItem>}
                      {media.microphones.map((d, idx) => (
                        <MenuItem key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Microphone ${idx + 1}`}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Live Microphone Level ({media.micLevel}%)
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={media.micLevel}
                      sx={{ mt: 0.75, height: 8, borderRadius: 4 }}
                    />
                  </Box>

                  <Paper variant="outlined" sx={{ p: 2.5, bgcolor: 'background.default', borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary" display="block">
                      Please unmute mic and speak this aloud:
                    </Typography>
                    <Typography variant="body1" fontStyle="italic" sx={{ mt: 0.5 }}>
                      &ldquo;my microphone is working correctly&rdquo;
                    </Typography>
                  </Paper>
                  <Button
                    variant={micPhrasePassed ? 'outlined' : 'contained'}
                    disabled={
                      micPermissionState !== 'allowed' ||
                      !media.micEnabled ||
                      !speechRecognition?.supported ||
                      speechRecognition?.listening
                    }
                    onClick={handleMicrophoneTest}
                  >
                    {speechRecognition?.listening
                      ? 'Listening for the test phrase...'
                      : micPhrasePassed
                        ? 'Microphone Test Passed'
                        : 'Start Microphone Test'}
                  </Button>
                  {micPhrase && (
                    <Alert severity={micPhrasePassed ? 'success' : 'warning'} variant="outlined">
                      {micPhrasePassed
                        ? `Recognized: “${micPhrase}”`
                        : `Heard: “${micPhrase}”. Please say “my microphone is working correctly”.`}
                    </Alert>
                  )}
                  {!speechRecognition?.supported && (
                    <Alert severity="error" variant="outlined">
                      Speech recognition is not supported in this browser, so the spoken test phrase cannot be verified.
                    </Alert>
                  )}

                  <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                    <Button
                      variant={media.micEnabled ? 'outlined' : 'contained'}
                      color={media.micEnabled ? 'success' : 'error'}
                      startIcon={media.micEnabled ? <Mic size={16} /> : <MicOff size={16} />}
                      onClick={media.toggleMic}
                    >
                      {media.micEnabled ? 'Microphone Active — Click to Mute' : 'Click to Unmute Mic'}
                    </Button>
                  </Box>

                  <Stack direction="row" spacing={1.5} justifyContent="space-between">
                    <Button variant="text" onClick={() => setDeviceStep(0)} sx={{ color: 'text.secondary' }}>
                      Back
                    </Button>
                    <Button
                      variant="contained"
                      disabled={
                        micPermissionState !== 'allowed' ||
                        !media.micEnabled ||
                        !micPhrasePassed
                      }
                      onClick={() => setDeviceStep(2)}
                    >
                      Next: Speaker Check
                    </Button>
                  </Stack>
                  {!micPhrasePassed && speechRecognition?.supported && (
                    <Alert severity="warning" variant="outlined">
                      Say the displayed test phrase and wait for it to be recognized before continuing.
                    </Alert>
                  )}
                </Stack>
              )}

              {deviceStep === 2 && (
                <Stack spacing={2.5}>
                  <Typography variant="h6" fontWeight={700}>
                    Speaker Check
                  </Typography>
                  <FormControl size="small" fullWidth>
                    <InputLabel>Output Device</InputLabel>
                    <Select
                      label="Output Device"
                      value={media.selectedSpeakerId || ''}
                      onChange={(e) => media.setSelectedSpeakerId(e.target.value)}
                    >
                      {media.speakers.length === 0 && <MenuItem value="">Default System Speaker</MenuItem>}
                      {media.speakers.map((d, idx) => (
                        <MenuItem key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Speaker ${idx + 1}`}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', borderRadius: 2 }}>
                    <Button
                      variant="outlined"
                      startIcon={<Volume2 size={16} />}
                      onClick={() => {
                        media.testSpeakerChime();
                        setSpeakerTested(true);
                        setSpeakerConfirmed(false);
                      }}
                    >
                      Play Test Sound
                    </Button>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5 }}>
                      {speakerTested ? 'Test chime played. Click Continue if you heard it clearly.' : 'Click to play a brief two-tone chime.'}
                    </Typography>
                    {speakerTested && (
                      <Stack direction="row" spacing={1.5} justifyContent="center" sx={{ mt: 2 }}>
                        <Button
                          variant={speakerConfirmed ? 'contained' : 'outlined'}
                          onClick={() => setSpeakerConfirmed(true)}
                        >
                          {speakerConfirmed ? 'Sound Confirmed' : 'Yes, I Heard the Sound'}
                        </Button>
                      </Stack>
                    )}
                  </Paper>

                  <Stack direction="row" spacing={1.5} justifyContent="space-between">
                    <Button variant="text" onClick={() => setDeviceStep(1)} sx={{ color: 'text.secondary' }}>
                      Back
                    </Button>
                    <Button
                      variant="contained"
                      disabled={!speakerTested || !speakerConfirmed}
                      onClick={() => setStage('summary')}
                    >
                      Finish Check
                    </Button>
                  </Stack>
                </Stack>
              )}
            </Paper>
          </Box>
        )}

        {stage === 'summary' && (
          <Paper variant="outlined" sx={{ width: '100%', maxWidth: 660, p: 4, borderRadius: 3 }}>
            <VideoTile
              stream={media.stream}
              cameraEnabled={media.cameraEnabled}
              micEnabled={media.micEnabled}
              label="Ready"
              avatarText="Y"
              minHeight={270}
            />
            <Typography variant="subtitle1" fontWeight={700} sx={{ mt: 3, mb: 2 }}>
              The following devices are ready!
            </Typography>
            <Stack spacing={1.5}>
              {[
                {
                  label: 'Camera',
                  value: media.cameras.find((c) => c.deviceId === media.selectedCameraId)?.label || (media.hasPermission ? 'Default Camera' : 'Text mode (optional)'),
                  ok: cameraPermissionState === 'allowed' && cameraConfirmed && media.cameraEnabled,
                },
                {
                  label: 'Microphone',
                  value: media.microphones.find((m) => m.deviceId === media.selectedMicId)?.label || (media.hasPermission ? 'Default Microphone' : 'Text mode (optional)'),
                  ok: micPermissionState === 'allowed' && media.micEnabled && micPhrasePassed,
                },
                {
                  label: 'Speaker',
                  value: media.speakers.find((s) => s.deviceId === media.selectedSpeakerId)?.label || 'Default System Speaker',
                  ok: speakerTested && speakerConfirmed,
                },
              ].map((row) => (
                <Stack
                  key={row.label}
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ py: 0.5 }}
                >
                  <Typography variant="body2">
                    <strong>{row.label}:</strong>{' '}
                    <Box component="span" sx={{ color: row.ok ? 'success.main' : 'text.secondary' }}>
                      {row.value}
                    </Box>
                  </Typography>
                  {row.ok ? (
                    <CheckCircle2 size={18} color="#10b981" />
                  ) : (
                    <Chip size="small" label="Optional" variant="outlined" />
                  )}
                </Stack>
              ))}
            </Stack>
            <Stack direction="row" spacing={2} sx={{ mt: 3.5 }}>
              <Button
                variant="outlined"
                fullWidth
                onClick={() => {
                  setDeviceStep(0);
                  setStage('devices');
                }}
                sx={{ borderColor: 'divider', color: 'text.primary' }}
              >
                Switch Devices
              </Button>
              <Button
                variant="contained"
                fullWidth
                disabled={!devicesReady || !compatibilityReady}
                onClick={() => setStage('lobby')}
              >
                Continue
              </Button>
            </Stack>
          </Paper>
        )}
      </Box>
    </Box>
  );
}
