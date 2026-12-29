import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { BarChart3, RefreshCw } from 'lucide-react';
import { analyticsApi } from '../api/analyticsApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Button from '../components/common/Button.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import PerformanceCharts from '../components/dashboard/PerformanceCharts.jsx';
import SkillInsightsPanel from '../components/dashboard/SkillInsightsPanel.jsx';

export default function AnalyticsPage() {
  const [performance, setPerformance] = useState(null);
  const [skills, setSkills] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [perfRes, skillsRes] = await Promise.all([
        analyticsApi.getPerformance(),
        analyticsApi.getSkills(),
      ]);
      setPerformance(perfRes.data);
      setSkills(skillsRes.data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load analytics data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) {
    return <LoadingSpinner label="Loading detailed analytics..." />;
  }

  if (error) {
    return (
      <Alert
        severity="error"
        action={
          <Button variant="secondary" onClick={loadAnalytics}>
            <RefreshCw size={14} />
            <span>Retry</span>
          </Button>
        }
      >
        {error}
      </Alert>
    );
  }

  const difficultyRows = performance?.difficultyBreakdown || [];
  const missingConcepts = skills?.missingConcepts || [];

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Typography variant="h5" fontWeight={700}>
          Performance Analytics
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Deep breakdown of score trends, difficulty levels, and recurring concept gaps.
        </Typography>
      </Paper>

      <PerformanceCharts
        scoreTrend={performance?.scoreTrend || []}
        skillPerformance={performance?.categoryBreakdown || []}
      />

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, height: '100%' }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              Performance by Difficulty
            </Typography>
            {difficultyRows.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No difficulty data yet"
                description="Complete interviews at Beginner, Intermediate, or Advanced levels to compare performance."
              />
            ) : (
              <Stack spacing={1.5}>
                {difficultyRows.map((row) => (
                  <Paper
                    key={row.difficulty}
                    variant="outlined"
                    sx={{ p: 2, borderRadius: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <Box>
                      <Typography variant="body2" fontWeight={600}>
                        {row.difficulty}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {row.completedCount} completed interview(s)
                      </Typography>
                    </Box>
                    <Chip color="primary" label={`${row.averageScore}%`} />
                  </Paper>
                ))}
              </Stack>
            )}
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, lg: 6 }}>
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, height: '100%' }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              Frequent Missing Concepts
            </Typography>
            {missingConcepts.length === 0 ? (
              <EmptyState
                title="No missing concepts recorded"
                description="Evaluated interview answers will surface key concepts you should reinforce."
              />
            ) : (
              <Stack spacing={1.25}>
                {missingConcepts.map((item) => (
                  <Paper
                    key={item.concept}
                    variant="outlined"
                    sx={{ p: 1.5, borderRadius: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <Typography variant="body2" fontWeight={500}>
                      {item.concept}
                    </Typography>
                    <Chip size="small" color="warning" variant="outlined" label={`${item.occurrences}x`} />
                  </Paper>
                ))}
              </Stack>
            )}
          </Paper>
        </Grid>
      </Grid>

      <SkillInsightsPanel
        strongAreas={skills?.strongAreas || []}
        weakAreas={skills?.weakAreas || []}
        learningRecommendations={skills?.learningRecommendations || []}
      />
    </Stack>
  );
}
