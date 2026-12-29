import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import { useTheme } from '@mui/material/styles';
import EmptyState from '../common/EmptyState.jsx';

export default function PerformanceCharts({ scoreTrend = [], skillPerformance = [] }) {
  const theme = useTheme();
  const gridStroke = theme.palette.mode === 'dark' ? 'rgba(148,163,184,0.16)' : '#e2e8f0';
  const tickColor = theme.palette.text.secondary;
  const tooltipStyle = {
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${gridStroke}`,
    borderRadius: 8,
    color: theme.palette.text.primary,
  };

  return (
    <Grid container spacing={2.5}>
      <Grid size={{ xs: 12, lg: 6 }}>
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, height: '100%' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Box>
              <Typography variant="subtitle1" fontWeight={600}>
                Interview Score Trend
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Completed interview scores over time
              </Typography>
            </Box>
            <TrendingUp size={18} color={theme.palette.primary.light} />
          </Stack>

          {scoreTrend.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No completed interview scores yet"
              description="Complete your first mock interview to track your score progression here."
            />
          ) : (
            <Box sx={{ height: 260, width: '100%', minWidth: 0 }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={scoreTrend} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: tickColor }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: tickColor }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="url(#scoreGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </Box>
          )}
        </Paper>
      </Grid>

      <Grid size={{ xs: 12, lg: 6 }}>
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, height: '100%' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Box>
              <Typography variant="subtitle1" fontWeight={600}>
                Skill Performance
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Average evaluation score by topic
              </Typography>
            </Box>
            <BarChart3 size={18} color={theme.palette.secondary.light} />
          </Stack>

          {skillPerformance.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No skill evaluations yet"
              description="Topic-level accuracy appears once your interview answers are evaluated."
            />
          ) : (
            <Box sx={{ height: 260, width: '100%', minWidth: 0 }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={skillPerformance.slice(0, 8)}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: tickColor }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: tickColor }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="averageScore" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          )}
        </Paper>
      </Grid>
    </Grid>
  );
}
