import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { AlertTriangle, CheckCircle2, Lightbulb, Pause, Play, Square, Volume2 } from 'lucide-react';
import Button from '../common/Button.jsx';

export default function EvaluationPanel({
  evaluation,
  hasMoreQuestions,
  onNextQuestion,
  onFinishInterview,
  finishing = false,
  speechSynthesis = null,
}) {
  if (!evaluation) return null;

  const score = Math.round(evaluation.overallScore ?? 0);
  const scoreColor = score >= 75 ? 'success' : score >= 55 ? 'warning' : 'error';
  const dimensions = Object.entries(evaluation.dimensionScores || {});

  function buildFeedbackSpeechText() {
    const strengthsText = (evaluation.strengths || []).slice(0, 2).join('. ');
    const improvementsText = (evaluation.suggestions || evaluation.weaknesses || [])
      .slice(0, 2)
      .join('. ');
    return `Your score is ${score} out of 100. Strengths: ${strengthsText || 'None noted'}. Suggestions: ${improvementsText || 'Keep practicing'}.`;
  }

  return (
    <Stack spacing={2.5}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ sm: 'center' }}
        spacing={1.5}
      >
        <Box>
          <Typography variant="h6" fontWeight={700}>
            AI Answer Evaluation
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Structured feedback based on expected concepts and your response
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          {speechSynthesis?.supported && (
            <>
              {!speechSynthesis.speaking ? (
                <Button variant="secondary" onClick={() => speechSynthesis.speak(buildFeedbackSpeechText())}>
                  <Volume2 size={15} />
                  <span>Listen to Feedback</span>
                </Button>
              ) : (
                <>
                  {speechSynthesis.paused ? (
                    <Button variant="secondary" onClick={speechSynthesis.resume}>
                      <Play size={15} />
                      <span>Resume</span>
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={speechSynthesis.pause}>
                      <Pause size={15} />
                      <span>Pause</span>
                    </Button>
                  )}
                  <Button variant="secondary" onClick={speechSynthesis.stop}>
                    <Square size={15} />
                    <span>Stop</span>
                  </Button>
                </>
              )}
            </>
          )}

          <Chip
            color={scoreColor}
            label={`${score} / 100`}
            sx={{ fontSize: '0.95rem', fontWeight: 700, px: 1, py: 2 }}
          />
        </Stack>
      </Stack>

      <Divider />

      {dimensions.length > 0 && (
        <Grid container spacing={1.5}>
          {dimensions.map(([key, val]) => (
            <Grid key={key} size={{ xs: 6, sm: 4 }}>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
                  {key.replace(/_/g, ' ')}
                </Typography>
                <Typography variant="subtitle1" fontWeight={700}>
                  {Math.round(val)}%
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Paper
            variant="outlined"
            sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(16, 185, 129, 0.08)', borderColor: 'rgba(16, 185, 129, 0.3)' }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center" color="success.main">
              <CheckCircle2 size={15} />
              <Typography variant="caption" fontWeight={700} sx={{ textTransform: 'uppercase' }}>
                Strengths
              </Typography>
            </Stack>
            <Box component="ul" sx={{ pl: 2.5, mt: 1, mb: 0, fontSize: '0.85rem' }}>
              {(evaluation.strengths || []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <Paper
            variant="outlined"
            sx={{ p: 2, borderRadius: 2, bgcolor: 'rgba(245, 158, 11, 0.08)', borderColor: 'rgba(245, 158, 11, 0.3)' }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center" color="warning.main">
              <AlertTriangle size={15} />
              <Typography variant="caption" fontWeight={700} sx={{ textTransform: 'uppercase' }}>
                Areas to Improve
              </Typography>
            </Stack>
            <Box component="ul" sx={{ pl: 2.5, mt: 1, mb: 0, fontSize: '0.85rem' }}>
              {(evaluation.weaknesses || []).map((item) => (
                <li key={item}>{item}</li>
              ))}
              {(evaluation.missingConcepts || []).map((concept) => (
                <li key={`miss-${concept}`}>Missing concept: {concept}</li>
              ))}
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {evaluation.improvedAnswer && (
        <Alert icon={<Lightbulb size={16} />} severity="info" variant="outlined">
          <Typography variant="caption" fontWeight={700} display="block" sx={{ mb: 0.5, textTransform: 'uppercase' }}>
            Improved Sample Answer
          </Typography>
          <Typography variant="body2">{evaluation.improvedAnswer}</Typography>
        </Alert>
      )}

      <Stack direction="row" justifyContent="flex-end" spacing={1.5} sx={{ pt: 1 }}>
        {hasMoreQuestions ? (
          <Button onClick={onNextQuestion}>Next Question</Button>
        ) : (
          <Button onClick={onFinishInterview} loading={finishing}>
            Complete Interview
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
