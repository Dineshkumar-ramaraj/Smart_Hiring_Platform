import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { MessageSquare } from 'lucide-react';

export default function QuestionCard({
  questionNumber,
  totalQuestions,
  questionText,
  category,
  difficulty,
  isFollowUp,
  streaming = false,
}) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ minWidth: 0 }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
          <Box
            sx={{
              display: 'flex',
              height: 30,
              width: 30,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 1.5,
              bgcolor: 'rgba(37, 99, 235, 0.14)',
              color: 'primary.light',
            }}
          >
            <MessageSquare size={15} />
          </Box>
          <Typography variant="caption" fontWeight={700} color="primary.light" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
            Question {questionNumber} of {totalQuestions}
          </Typography>
        </Stack>

        <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ minWidth: 0 }}>
          {category && <Chip size="small" variant="outlined" label={category} />}
          {difficulty && <Chip size="small" color="primary" variant="outlined" label={difficulty} />}
          {isFollowUp && <Chip size="small" color="secondary" variant="outlined" label="Follow-Up" />}
        </Stack>
      </Stack>

      <Box sx={{ mt: 2, minWidth: 0 }}>
        {streaming && !questionText ? (
          <Stack direction="row" spacing={1.25} alignItems="center" color="text.secondary">
            <CircularProgress size={16} />
            <Typography variant="body2">Generating personalized question...</Typography>
          </Stack>
        ) : (
          <Typography variant="body1" fontWeight={500} sx={{ lineHeight: 1.7, overflowWrap: 'anywhere' }}>
            {questionText}
            {streaming && (
              <Box
                component="span"
                sx={{
                  display: 'inline-block',
                  ml: 0.5,
                  width: 6,
                  height: 16,
                  bgcolor: 'primary.light',
                  verticalAlign: 'middle',
                  animation: 'blink 1s step-end infinite',
                  '@keyframes blink': { '50%': { opacity: 0 } },
                }}
              />
            )}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
