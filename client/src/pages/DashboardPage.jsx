import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  Award,
  BarChart2,
  CheckCircle2,
  Code2,
  FileText,
  Layers,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { analyticsApi } from '../api/analyticsApi.js';
import { useAuth } from '../hooks/useAuth.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import PerformanceCharts from '../components/dashboard/PerformanceCharts.jsx';
import RecentInterviewsTable from '../components/dashboard/RecentInterviewsTable.jsx';
import SkillInsightsPanel from '../components/dashboard/SkillInsightsPanel.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await analyticsApi.getOverview();
      setOverview(res.data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading) {
    return <LoadingSpinner label="Loading your analytics..." />;
  }

  if (error) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" startIcon={<RefreshCw size={14} />} onClick={loadOverview}>
            Retry
          </Button>
        }
      >
        {error}
      </Alert>
    );
  }

  const summary = overview?.summary || {};
  const resumeStatus = summary.resumeStatus;

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ md: 'center' }}
          spacing={2}
        >
          <Box>
            <Typography
              variant="caption"
              fontWeight={700}
              color="primary.light"
              sx={{ textTransform: 'uppercase', letterSpacing: 0.8 }}
            >
              Candidate Overview
            </Typography>
            <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
              Welcome back, {user?.name || 'Candidate'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Track your interview readiness, coding accuracy, and skill progression.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1.25} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Paper
              variant="outlined"
              sx={{ px: 1.75, py: 0.75, borderRadius: 2, display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.78rem' }}
            >
              <FileText size={14} />
              <Typography component="span" variant="caption" fontWeight={600} color="text.secondary">
                Resume Status:
              </Typography>
              <Typography component="span" variant="caption" fontWeight={700} color="primary.light">
                {resumeStatus ? `${resumeStatus.status} (${resumeStatus.fileName})` : 'Not uploaded'}
              </Typography>
            </Paper>
            <Button
              component={Link}
              to="/interviews/create"
              variant="contained"
              size="small"
              startIcon={<Plus size={15} />}
            >
              New Interview
            </Button>
            <Button
              component={Link}
              to="/analytics"
              variant="outlined"
              size="small"
              startIcon={<BarChart2 size={15} />}
              sx={{ borderColor: 'divider', color: 'text.primary' }}
            >
              Detailed Analytics
            </Button>
          </Stack>
        </Stack>
      </Paper>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="Total Interviews"
            value={summary.totalInterviews ?? 0}
            subtitle="All created sessions"
            icon={Layers}
            accent="indigo"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="Completed Interviews"
            value={summary.completedInterviews ?? 0}
            subtitle="Evaluated & finalized"
            icon={CheckCircle2}
            accent="emerald"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="Average Score"
            value={`${summary.averageScore ?? 0}%`}
            subtitle="Across completed interviews"
            icon={Award}
            accent="violet"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="Coding Accuracy"
            value={`${summary.codingAccuracy ?? 0}%`}
            subtitle={`${summary.codingAcceptedSubmissions ?? 0}/${summary.codingTotalSubmissions ?? 0} accepted`}
            icon={Code2}
            accent="amber"
          />
        </Grid>
      </Grid>

      <PerformanceCharts
        scoreTrend={overview?.scoreTrend || []}
        skillPerformance={overview?.skillPerformance || []}
      />

      <RecentInterviewsTable interviews={overview?.recentInterviews || []} />

      <SkillInsightsPanel
        strongAreas={overview?.strongAreas || []}
        weakAreas={overview?.weakAreas || []}
        learningRecommendations={overview?.learningRecommendations || []}
      />
    </Stack>
  );
}
