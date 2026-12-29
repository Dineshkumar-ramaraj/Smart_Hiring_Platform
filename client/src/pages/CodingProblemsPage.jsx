import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import MuiButton from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import Grid from '@mui/material/Grid';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Code2, Search, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { codingApi } from '../api/codingApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';

const DIFFICULTY_COLOR = {
  BEGINNER: 'success',
  INTERMEDIATE: 'warning',
  ADVANCED: 'error',
};

export default function CodingProblemsPage() {
  const navigate = useNavigate();
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');

  const [genTopic, setGenTopic] = useState('');
  const [genDifficulty, setGenDifficulty] = useState('INTERMEDIATE');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadProblems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await codingApi.listProblems({
        search: debouncedSearch || undefined,
        difficulty: difficulty || undefined,
      });
      setProblems(res.data?.items || []);
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to load coding problems'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, difficulty]);

  useEffect(() => {
    loadProblems();
  }, [loadProblems]);

  async function handleGenerateProblem(e) {
    e.preventDefault();
    if (!genTopic.trim()) {
      toast.error('Enter a topic to generate a challenge');
      return;
    }
    setGenerating(true);
    try {
      const res = await codingApi.generateProblem({
        topic: genTopic.trim(),
        difficulty: genDifficulty,
      });
      const created = res.data?.problem;
      toast.success('AI coding challenge generated!');
      if (created?.id) {
        navigate(`/coding/${created.id}`);
      } else {
        await loadProblems();
      }
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Unable to generate coding challenge'));
    } finally {
      setGenerating(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={2}>
          <Box>
            <Typography variant="h5" fontWeight={700}>
              Coding Practice
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Solve algorithmic problems with live Judge0 execution and AI code reviews.
            </Typography>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              size="small"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search problems..."
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={15} />
                  </InputAdornment>
                ),
              }}
            />

            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel id="coding-diff-label">Difficulty</InputLabel>
              <Select
                labelId="coding-diff-label"
                label="Difficulty"
                inputProps={{ 'aria-label': 'Filter by difficulty' }}
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <MenuItem value="">All Difficulties</MenuItem>
                <MenuItem value="BEGINNER">Beginner</MenuItem>
                <MenuItem value="INTERMEDIATE">Intermediate</MenuItem>
                <MenuItem value="ADVANCED">Advanced</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </Stack>

        <Paper
          component="form"
          onSubmit={handleGenerateProblem}
          variant="outlined"
          sx={{
            mt: 2.5,
            p: 2,
            borderRadius: 2.5,
            bgcolor: 'rgba(37, 99, 235, 0.08)',
            borderColor: 'rgba(37, 99, 235, 0.25)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={0.75} alignItems="center" color="primary.light">
            <Sparkles size={16} />
            <Typography variant="caption" fontWeight={700}>
              Generate Custom AI Challenge:
            </Typography>
          </Stack>
          <TextField
            size="small"
            value={genTopic}
            onChange={(e) => setGenTopic(e.target.value)}
            placeholder="Topic (e.g. Sliding Window, Graphs, Binary Search)"
            sx={{ flex: 1, minWidth: 220 }}
          />
          <FormControl size="small" sx={{ minWidth: 145 }}>
            <Select
              inputProps={{ 'aria-label': 'Generated challenge difficulty' }}
              value={genDifficulty}
              onChange={(e) => setGenDifficulty(e.target.value)}
            >
              <MenuItem value="BEGINNER">Beginner</MenuItem>
              <MenuItem value="INTERMEDIATE">Intermediate</MenuItem>
              <MenuItem value="ADVANCED">Advanced</MenuItem>
            </Select>
          </FormControl>
          <Button type="submit" loading={generating}>
            <Sparkles size={15} />
            <span>Generate Problem</span>
          </Button>
        </Paper>
      </Paper>

      {loading ? (
        <LoadingSpinner label="Loading coding problems..." />
      ) : problems.length === 0 ? (
        <EmptyState
          icon={Code2}
          title="No coding problems match your filter"
          description="Clear your search or generate a fresh AI challenge above."
        />
      ) : (
        <Grid container spacing={2}>
          {problems.map((problem) => (
            <Grid key={problem.id} size={{ xs: 12, sm: 6 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                  <Box>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Typography variant="caption" fontWeight={700} color="primary.light" sx={{ textTransform: 'uppercase' }}>
                        {problem.category}
                      </Typography>
                      <Chip
                        size="small"
                        variant="outlined"
                        color={DIFFICULTY_COLOR[problem.difficulty] || 'default'}
                        label={problem.difficulty}
                      />
                    </Stack>
                    <Typography variant="h6" fontWeight={700} sx={{ mt: 1 }}>
                      {problem.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Languages: {(problem.supportedLanguages || []).join(', ')}
                    </Typography>
                  </Box>

                  <Box sx={{ mt: 2.5, display: 'flex', justifyContent: 'flex-end' }}>
                    <MuiButton
                      component={Link}
                      to={`/coding/${problem.id}`}
                      variant="contained"
                      size="small"
                      startIcon={<Code2 size={15} />}
                    >
                      Solve Challenge
                    </MuiButton>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Stack>
  );
}
