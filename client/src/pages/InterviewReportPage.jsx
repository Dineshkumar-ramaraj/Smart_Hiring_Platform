import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import MuiButton from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { AlertTriangle, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { interviewApi } from '../api/interviewApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Button from '../components/common/Button.jsx';
import ScoreSummaryCards from '../components/reports/ScoreSummaryCards.jsx';
import CategoryCharts from '../components/reports/CategoryCharts.jsx';
import LearningRoadmap from '../components/reports/LearningRoadmap.jsx';

export default function InterviewReportPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await interviewApi.getReport(id);
      setData(res.data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load performance report'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (loading) {
    return <LoadingSpinner label="Loading performance report..." />;
  }

  if (error) {
    return (
      <Alert
        severity="error"
        action={
          <Stack direction="row" spacing={1}>
            <Button variant="secondary" size="small" onClick={loadReport}>
              <RefreshCw size={14} />
              <span>Retry</span>
            </Button>
            <MuiButton component={Link} to="/history" variant="outlined" size="small">
              Back to History
            </MuiButton>
          </Stack>
        }
      >
        {error}
      </Alert>
    );
  }

  const interview = data?.interview;
  const report = data?.report;

  return (
    <Stack spacing={3}>
      <MuiButton
        component={Link}
        to="/history"
        variant="text"
        size="small"
        startIcon={<ArrowLeft size={16} />}
        sx={{ alignSelf: 'flex-start', color: 'text.secondary' }}
      >
        Back to Interview History
      </MuiButton>

      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Typography variant="caption" fontWeight={700} color="primary.light" sx={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>
          Final Performance Report
        </Typography>
        <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
          {interview?.title}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {interview?.jobRole} · {interview?.interviewType} · {interview?.difficulty}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2, lineHeight: 1.7 }}>
          {report?.summary}
        </Typography>
      </Paper>

      <ScoreSummaryCards overallScore={report?.overallScore} categoryScores={report?.categoryScores} />

      <CategoryCharts categoryScores={report?.categoryScores} questions={interview?.questions || []} />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, height: '100%' }}>
            <Stack direction="row" spacing={1} alignItems="center" color="success.main">
              <CheckCircle2 size={16} />
              <Typography variant="subtitle2" fontWeight={700}>
                Strengths
              </Typography>
            </Stack>
            <Box component="ul" sx={{ pl: 2.5, mt: 1.5, mb: 0, fontSize: '0.875rem' }}>
              {(report?.strengths || []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, height: '100%' }}>
            <Stack direction="row" spacing={1} alignItems="center" color="warning.main">
              <AlertTriangle size={16} />
              <Typography variant="subtitle2" fontWeight={700}>
                Weaknesses
              </Typography>
            </Stack>
            <Box component="ul" sx={{ pl: 2.5, mt: 1.5, mb: 0, fontSize: '0.875rem' }}>
              {(report?.weaknesses || []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, height: '100%' }}>
            <Typography variant="subtitle2" fontWeight={700}>
              Missing Concepts
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1.5 }}>
              {(report?.missingConcepts || []).length === 0 ? (
                <Typography variant="caption" color="text.secondary">
                  No missing concepts flagged.
                </Typography>
              ) : (
                report.missingConcepts.map((concept) => (
                  <Chip key={concept} size="small" color="warning" variant="outlined" label={concept} />
                ))
              )}
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
          Question-Wise Evaluation
        </Typography>
        <Stack spacing={2}>
          {(interview?.questions || []).map((q) => (
            <Paper key={q.id} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
                <Typography variant="body2" fontWeight={600}>
                  Q{q.order}: {q.question}
                </Typography>
                <Chip
                  size="small"
                  color="primary"
                  label={`${Math.round(q.answer?.evaluation?.overallScore ?? 0)}%`}
                />
              </Stack>
              {q.answer?.answerText && (
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                  <strong>Your Answer:</strong> {q.answer.answerText}
                </Typography>
              )}
              {q.answer?.evaluation?.improvedAnswer && (
                <Alert severity="info" variant="outlined" sx={{ mt: 1.5, py: 0.5 }}>
                  <Typography variant="caption">
                    <strong>Suggested Improvement:</strong> {q.answer.evaluation.improvedAnswer}
                  </Typography>
                </Alert>
              )}
            </Paper>
          ))}
        </Stack>
      </Paper>

      <LearningRoadmap
        recommendations={report?.recommendations || []}
        recommendedTopics={report?.recommendedTopics || []}
        learningRoadmap={report?.learningRoadmap || []}
      />
    </Stack>
  );
}
