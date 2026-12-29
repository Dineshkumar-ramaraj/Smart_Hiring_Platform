import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Bug, CheckCircle2, HelpCircle, RefreshCw, Sparkles } from 'lucide-react';
import Button from '../common/Button.jsx';

export default function CodeReviewPanel({
  review,
  reviewUnavailable = false,
  onRetry,
  retrying = false,
}) {
  if (reviewUnavailable) {
    return (
      <Alert
        severity="warning"
        variant="outlined"
        action={
          onRetry && (
            <Button variant="secondary" loading={retrying} onClick={onRetry}>
              <RefreshCw size={14} />
              <span>Retry AI Review</span>
            </Button>
          )
        }
      >
        Your verified Judge0 submission was saved, but the AI Code Review service is temporarily unavailable.
      </Alert>
    );
  }

  if (!review) return null;

  return (
    <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Sparkles size={18} />
          <Typography variant="h6" fontWeight={700}>
            AI Code Review
          </Typography>
        </Stack>
        <Chip color="primary" label={`Quality Score: ${Math.round(review.code_quality_score)} / 100`} />
      </Stack>

      <Divider sx={{ my: 2 }} />

      <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5, lineHeight: 1.65 }}>
        {review.correctness_analysis}
      </Typography>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase' }}>
              Time Complexity
            </Typography>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 0.5 }}>
              {review.time_complexity}
            </Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase' }}>
              Space Complexity
            </Typography>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 0.5 }}>
              {review.space_complexity}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {(review.bugs || []).length > 0 && (
        <Alert severity="error" variant="outlined" icon={<Bug size={16} />} sx={{ mb: 2 }}>
          <Typography variant="caption" fontWeight={700} display="block" sx={{ textTransform: 'uppercase', mb: 0.5 }}>
            Identified Issues
          </Typography>
          <Box component="ul" sx={{ pl: 2, m: 0, fontSize: '0.85rem' }}>
            {review.bugs.map((bug) => (
              <li key={bug}>{bug}</li>
            ))}
          </Box>
        </Alert>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
            <Stack direction="row" spacing={0.75} alignItems="center" color="primary.light">
              <CheckCircle2 size={15} />
              <Typography variant="caption" fontWeight={700} sx={{ textTransform: 'uppercase' }}>
                Optimizations &amp; Best Practices
              </Typography>
            </Stack>
            <Box component="ul" sx={{ pl: 2.5, mt: 1, mb: 0, fontSize: '0.85rem' }}>
              {[...(review.optimization_suggestions || []), ...(review.best_practices || [])].map(
                (item) => (
                  <li key={item}>{item}</li>
                )
              )}
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
            <Stack direction="row" spacing={0.75} alignItems="center" color="secondary.light">
              <HelpCircle size={15} />
              <Typography variant="caption" fontWeight={700} sx={{ textTransform: 'uppercase' }}>
                Follow-Up Questions
              </Typography>
            </Stack>
            <Box component="ul" sx={{ pl: 2.5, mt: 1, mb: 0, fontSize: '0.85rem' }}>
              {(review.follow_up_questions || []).map((q) => (
                <li key={q}>{q}</li>
              ))}
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {review.improved_approach && (
        <Alert severity="info" variant="outlined" sx={{ mt: 2 }}>
          <Typography variant="caption" fontWeight={700} display="block" sx={{ textTransform: 'uppercase', mb: 0.5 }}>
            Improved Approach
          </Typography>
          <Typography variant="body2">{review.improved_approach}</Typography>
        </Alert>
      )}
    </Paper>
  );
}
