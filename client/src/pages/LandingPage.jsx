import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Container from '@mui/material/Container';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Code2, FileText, Mic, Server, ShieldCheck } from 'lucide-react';
import { fetchHealthStatus } from '../api/healthApi.js';
import { useAuth } from '../hooks/useAuth.js';
import StatusBadge from '../components/common/StatusBadge.jsx';

const PLATFORM_PILLARS = [
  {
    icon: FileText,
    title: 'Resume Intelligence',
    description: 'Upload PDF resumes for secure text extraction and AI skill-gap analysis.',
  },
  {
    icon: Mic,
    title: 'Live AI & Voice Studio',
    description: 'Camera/mic pre-flight lobby, animated AI persona, real-time SSE streaming, and voice dictation.',
  },
  {
    icon: Code2,
    title: 'Shared Code Editor',
    description: 'Monaco Editor paired with Judge0 multi-language execution and AI code reviews.',
  },
  {
    icon: ShieldCheck,
    title: 'Proctored & Resilient',
    description: 'Tab-switch tracking, live ping indicator, PostgreSQL source of truth, and MongoDB telemetry.',
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadHealth() {
      try {
        const res = await fetchHealthStatus();
        if (active) {
          setHealth(res.data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Backend API unreachable');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHealth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, md: 7 } }}>
      <Paper variant="outlined" sx={{ p: { xs: 3, md: 6 }, borderRadius: 4 }}>
        <Box sx={{ maxWidth: 740 }}>
          <Typography
            variant="caption"
            fontWeight={700}
            color="primary.light"
            sx={{ textTransform: 'uppercase', letterSpacing: 1 }}
          >
            AI-Powered Interview &amp; Coding Studio
          </Typography>
          <Typography variant="h4" fontWeight={700} sx={{ mt: 1.5, fontSize: { xs: '1.85rem', md: '2.4rem' } }}>
            Practice Technical, HR, and Coding Interviews in a Real-Time AI Room
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 2, lineHeight: 1.7 }}>
            Full pre-flight camera &amp; microphone check, live 3-pane studio with shared code editor,
            adaptive Gemini/OpenAI evaluations, and comprehensive performance reports.
          </Typography>
          <Stack direction="row" spacing={1.5} sx={{ mt: 3, flexWrap: 'wrap' }}>
            <Button
              component={Link}
              to={isAuthenticated ? '/interviews/create' : '/register'}
              variant="contained"
              size="large"
            >
              {isAuthenticated ? 'Launch New Interview' : 'Start Free Practice'}
            </Button>
          </Stack>
        </Box>

        <Paper variant="outlined" sx={{ mt: 5, p: 2.5, borderRadius: 3, bgcolor: 'background.default' }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
            <Server size={16} />
            <Typography variant="subtitle2" fontWeight={600}>
              Live Service Connectivity
            </Typography>
          </Stack>

          {loading ? (
            <Typography variant="body2" color="text.secondary">
              Checking backend health...
            </Typography>
          ) : error ? (
            <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1.5}>
              <StatusBadge label="Express API" status="down" />
              <Typography variant="caption" color="text.secondary">
                Start the Express server on port 5000 to verify live connectivity ({error}).
              </Typography>
            </Stack>
          ) : (
            <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1.25}>
              <StatusBadge label="Express API" status={health?.status} />
              <StatusBadge label="PostgreSQL" status={health?.databases?.postgres?.status} />
              <StatusBadge label="MongoDB" status={health?.databases?.mongo?.status} />
              <StatusBadge label="FastAPI AI" status={health?.aiService?.status} />
              {health?.aiService?.status === 'up' && health?.aiService?.llmConfigured === false && (
                <Alert severity="warning" variant="outlined" sx={{ py: 0, px: 1.5 }}>
                  Configure LLM_API_KEY in ai-service/.env for live AI responses
                </Alert>
              )}
            </Stack>
          )}
        </Paper>
      </Paper>

      <Grid container spacing={2.5} sx={{ mt: 2 }}>
        {PLATFORM_PILLARS.map((item) => {
          const Icon = item.icon;
          return (
            <Grid key={item.title} size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      height: 40,
                      width: 40,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 2,
                      bgcolor: 'rgba(37, 99, 235, 0.14)',
                      color: 'primary.light',
                    }}
                  >
                    <Icon size={20} />
                  </Box>
                  <Typography variant="subtitle1" fontWeight={600} sx={{ mt: 2 }}>
                    {item.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {item.description}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>
    </Container>
  );
}
