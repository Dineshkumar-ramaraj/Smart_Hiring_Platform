import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import EmptyState from '../common/EmptyState.jsx';

export default function CategoryCharts({ categoryScores = {}, questions = [] }) {
  const theme = useTheme();
  const gridStroke = theme.palette.mode === 'dark' ? 'rgba(148,163,184,0.16)' : '#e2e8f0';
  const tickColor = theme.palette.text.secondary;
  const tooltipStyle = {
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${gridStroke}`,
    borderRadius: 8,
    color: theme.palette.text.primary,
  };

  const radarData = [
    { metric: 'Technical', score: Math.round(categoryScores.technical ?? 0) },
    { metric: 'Communication', score: Math.round(categoryScores.communication ?? 0) },
    { metric: 'Problem Solving', score: Math.round(categoryScores.problem_solving ?? 0) },
    { metric: 'Coding', score: Math.round(categoryScores.coding ?? 0) },
  ];

  const questionData = (questions || []).map((q) => ({
    label: `Q${q.order}`,
    score: Math.round(q.answer?.evaluation?.overallScore ?? 0),
  }));

  return (
    <Grid container spacing={2.5}>
      <Grid size={{ xs: 12, lg: 6 }}>
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="subtitle1" fontWeight={600}>
            Competency Radar
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
            Performance across evaluation dimensions
          </Typography>

          <Box sx={{ height: 260, width: '100%', minWidth: 0 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <RadarChart data={radarData}>
                <PolarGrid stroke={gridStroke} />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12, fill: tickColor }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10, fill: tickColor }} />
                <Radar
                  name="Score"
                  dataKey="score"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.28}
                />
                <Tooltip contentStyle={tooltipStyle} />
              </RadarChart>
            </ResponsiveContainer>
          </Box>
        </Paper>
      </Grid>

      <Grid size={{ xs: 12, lg: 6 }}>
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="subtitle1" fontWeight={600}>
            Question-Wise Scores
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
            Score distribution per interview prompt
          </Typography>

          {questionData.length === 0 ? (
            <EmptyState
              title="No question scores available"
              description="Individual question scores appear once questions have been evaluated."
            />
          ) : (
            <Box sx={{ height: 260, width: '100%', minWidth: 0 }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={questionData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: tickColor }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: tickColor }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="score" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          )}
        </Paper>
      </Grid>
    </Grid>
  );
}
