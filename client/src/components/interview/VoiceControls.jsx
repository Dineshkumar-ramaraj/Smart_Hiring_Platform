import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Mic } from 'lucide-react';

export default function VoiceControls({
  questionText,
  speechSynthesis,
  speechRecognition,
  onTranscriptFinalized,
  disabled = false,
}) {
  const { supported: ttsSupported, speaking } = speechSynthesis;

  const {
    supported: sttSupported,
    listening,
    interimTranscript,
    error: sttError,
  } = speechRecognition;

  return (
    <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5 }}>
      <Stack direction="row" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1.5}>
        <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
          {ttsSupported ? (
            <Chip
              size="small"
              variant="outlined"
              color={speaking ? 'primary' : 'default'}
              label={speaking ? 'AI interviewer speaking' : 'Question ready'}
            />
          ) : (
            <Typography variant="caption" color="text.secondary">
              Audio playback is unavailable in this browser; text mode active.
            </Typography>
          )}
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center">
          {sttSupported ? (
            <Chip
              size="small"
              color={listening ? 'success' : 'default'}
              variant={listening ? 'filled' : 'outlined'}
              icon={<Mic size={14} />}
              label={listening ? 'Listening — speak now' : 'Microphone is starting'}
            />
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
