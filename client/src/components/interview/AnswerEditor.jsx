import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Send } from 'lucide-react';
import Button from '../common/Button.jsx';

export default function AnswerEditor({
  value,
  onChange,
  onSubmit,
  submitting = false,
  disabled = false,
  autoSubmit = false,
}) {
  function handleSubmit(e) {
    e.preventDefault();
    if (!value.trim() || submitting || disabled) return;
    onSubmit(value.trim());
  }

  return (
    <Box
      component="form"
      onSubmit={handleSubmit}
      sx={{ display: 'flex', flexDirection: 'column', flex: 1, width: '100%', minWidth: 0 }}
    >
      <Stack
        direction="row"
        alignItems="center"
        sx={{ mb: 1, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 1 }}
      >
        <Typography component="label" htmlFor="interview-answer" variant="subtitle2" fontWeight={600}>
          Your Answer
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {value.length} chars
        </Typography>
      </Stack>

      <TextField
        id="interview-answer"
        multiline
        minRows={6}
        maxRows={14}
        fullWidth
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || submitting}
        placeholder="Explain your approach clearly, including architecture, trade-offs, and concrete examples..."
        sx={{ flex: 1, minWidth: 0 }}
      />

      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
        {autoSubmit ? (
          <Typography variant="caption" color="text.secondary">
            {submitting
              ? 'Sending answer to the interviewer...'
              : 'Voice answer submits automatically after 10 seconds of silence'}
          </Typography>
        ) : (
          <Button type="submit" loading={submitting} disabled={disabled || value.trim().length < 2}>
            <Send size={15} />
            <span>Submit Answer</span>
          </Button>
        )}
      </Box>
    </Box>
  );
}
