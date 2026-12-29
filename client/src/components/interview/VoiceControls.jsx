import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Mic, MicOff, Pause, Play, Square, Volume2 } from 'lucide-react';
import Button from '../common/Button.jsx';

export default function VoiceControls({
  questionText,
  speechSynthesis,
  speechRecognition,
  onTranscriptFinalized,
  disabled = false,
}) {
  const {
    supported: ttsSupported,
    speaking,
    paused,
    speak,
    pause,
    resume,
    stop,
  } = speechSynthesis;

  const {
    supported: sttSupported,
    listening,
    interimTranscript,
    error: sttError,
    startListening,
    stopListening,
  } = speechRecognition;

  return (
    <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5 }}>
      <Stack direction="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1.5}>
        <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
          {ttsSupported ? (
            !speaking ? (
              <Button
                variant="secondary"
                size="small"
                disabled={disabled || !questionText}
                onClick={() => speak(questionText)}
              >
                <Volume2 size={15} />
                <span>Play Question</span>
              </Button>
            ) : (
              <>
                {paused ? (
                  <Button variant="secondary" size="small" onClick={resume}>
                    <Play size={15} />
                    <span>Resume Playback</span>
                  </Button>
                ) : (
                  <Button variant="secondary" size="small" onClick={pause}>
                    <Pause size={15} />
                    <span>Pause Playback</span>
                  </Button>
                )}
                <Button variant="secondary" size="small" onClick={stop}>
                  <Square size={15} />
                  <span>Stop Playback</span>
                </Button>
              </>
            )
          ) : (
            <Typography variant="caption" color="text.secondary">
              Audio playback is unavailable in this browser; text mode active.
            </Typography>
          )}
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center">
          {sttSupported ? (
            listening ? (
              <Button variant="danger" size="small" onClick={stopListening}>
                <MicOff size={15} />
                <span>Stop Listening</span>
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="small"
                disabled={disabled}
                onClick={() => startListening(onTranscriptFinalized)}
              >
                <Mic size={15} />
                <span>Speak Answer</span>
              </Button>
            )
          ) : (
            <Chip size="small" variant="outlined" label="Voice dictation unsupported — type answer below" />
          )}
        </Stack>
      </Stack>

      {listening && (
        <Alert severity="info" sx={{ mt: 1.5 }} variant="outlined">
          <strong>Listening...</strong>{' '}
          {interimTranscript ? (
            <em>{interimTranscript}</em>
          ) : (
            'Speak your answer clearly. Recognized text is editable and will not auto-submit.'
          )}
        </Alert>
      )}

      {sttError && (
        <Alert severity="warning" sx={{ mt: 1.5 }} variant="outlined">
          {sttError}
        </Alert>
      )}
    </Paper>
  );
}
