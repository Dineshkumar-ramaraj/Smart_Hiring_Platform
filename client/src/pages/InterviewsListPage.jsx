import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { MessageSquare, MonitorCheck, Play, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { interviewApi } from '../api/interviewApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';

const STATUS_COLOR = {
  COMPLETED: 'success',
  IN_PROGRESS: 'primary',
  INTERRUPTED: 'warning',
  DRAFT: 'default',
};

export default function InterviewsListPage() {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadInterviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await interviewApi.list({ limit: 20 });
      setInterviews(res.data?.items || []);
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to load interviews'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInterviews();
  }, [loadInterviews]);

  return (
    <Stack spacing={3}>
      <Paper
        variant="outlined"
        sx={{
          p: 3,
          borderRadius: 3,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h5" fontWeight={700}>
            AI Mock Interviews
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Configure technical, HR, system design, or coding rounds in our live studio room.
          </Typography>
        </Box>

        <Button component={Link} to="/interviews/create" variant="contained" startIcon={<Plus size={16} />}>
          New Interview
        </Button>
      </Paper>

      {loading ? (
        <LoadingSpinner label="Loading your interviews..." />
      ) : interviews.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No interviews configured yet"
          description="Create a personalized AI mock interview tailored to your target job role and stack."
          action={
            <Button component={Link} to="/interviews/create" variant="contained" startIcon={<Plus size={16} />}>
              Start First Interview
            </Button>
          }
        />
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
          {interviews.map((item, idx) => (
            <Box key={item.id}>
              {idx > 0 && <Divider />}
              <Box
                sx={{
                  px: 3,
                  py: 2.25,
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) 280px' },
                  alignItems: 'center',
                  gap: 2,
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr) 112px',
                      alignItems: 'center',
                      gap: 1.25,
                    }}
                  >
                    <Typography variant="subtitle1" fontWeight={600}>
                      {item.title}
                    </Typography>
                    <Chip
                      size="small"
                      variant="outlined"
                      color={STATUS_COLOR[item.status] || 'default'}
                      label={item.status}
                      sx={{ width: 112, justifyContent: 'center' }}
                    />
                  </Box>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                    {item.jobRole} · {item.interviewType} · {item.difficulty} ·{' '}
                    {item.currentQuestionOrder}/{item.totalQuestions} questions
                  </Typography>
                </Box>

                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  justifyContent={{ xs: 'flex-start', sm: 'flex-end' }}
                  sx={{ minWidth: 0 }}
                >
                  <Box sx={{ width: 40, flex: '0 0 40px', display: 'flex', justifyContent: 'center' }}>
                    {item.overallScore !== null && item.overallScore !== undefined && (
                      <Chip size="small" color="primary" label={`${item.overallScore}%`} />
                    )}
                  </Box>
                  {item.status === 'COMPLETED' ? (
                    <Button
                      component={Link}
                      to={`/interviews/${item.id}/report`}
                      variant="contained"
                      size="small"
                      sx={{ width: 84, minWidth: 84 }}
                    >
                      Report
                    </Button>
                  ) : (
                    <Button
                      component={Link}
                      to={`/interviews/${item.id}/lobby`}
                      variant="outlined"
                      size="small"
                      startIcon={<MonitorCheck size={14} />}
                      sx={{ width: 84, minWidth: 84, borderColor: 'divider', color: 'text.primary' }}
                    >
                      Lobby
                    </Button>
                  )}
                  <Button
                    component={Link}
                    to={`/interviews/${item.id}`}
                    variant={item.status === 'COMPLETED' ? 'outlined' : 'contained'}
                    size="small"
                    startIcon={<Play size={14} />}
                    sx={{
                      width: 96,
                      minWidth: 96,
                      ...(item.status === 'COMPLETED' ? { borderColor: 'divider', color: 'text.primary' } : {}),
                    }}
                  >
                    {item.status === 'COMPLETED' ? 'Review' : 'Continue'}
                  </Button>
                </Stack>
              </Box>
            </Box>
          ))}
        </Paper>
      )}
    </Stack>
  );
}
