import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import MuiButton from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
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
import { BarChart3, ChevronLeft, ChevronRight, Clock, Play, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { interviewApi } from '../api/interviewApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';

const STATUS_COLOR = {
  COMPLETED: 'success',
  IN_PROGRESS: 'primary',
  INTERRUPTED: 'warning',
  DRAFT: 'default',
};

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [debouncedRole, setDebouncedRole] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedRole(role), 300);
    return () => clearTimeout(timer);
  }, [role]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await interviewApi.list({
        page,
        limit: 8,
        search: debouncedSearch || undefined,
        role: debouncedRole || undefined,
        difficulty: difficulty || undefined,
        status: status || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      setItems(res.data?.items || []);
      setPagination(res.data?.pagination || { page: 1, limit: 8, total: 0, totalPages: 1 });
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Unable to load interview history'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, debouncedRole, difficulty, status, fromDate, toDate]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  function resetFilters() {
    setSearch('');
    setRole('');
    setDebouncedSearch('');
    setDebouncedRole('');
    setDifficulty('');
    setStatus('');
    setFromDate('');
    setToDate('');
    setPage(1);
  }

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
          <Box>
            <Typography variant="h5" fontWeight={700}>
              Interview History
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Search past interviews, resume interrupted sessions, and inspect detailed AI reports.
            </Typography>
          </Box>
          <Button variant="secondary" onClick={resetFilters}>
            Clear Filters
          </Button>
        </Stack>

        <Grid container spacing={1.5} sx={{ mt: 2 }}>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search title or type..."
              slotProps={{
                htmlInput: { 'aria-label': 'Search interviews' },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={15} />
                    </InputAdornment>
                  ),
                },
              }}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6, lg: 2 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Job role..."
              slotProps={{ htmlInput: { 'aria-label': 'Filter by role' } }}
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setPage(1);
              }}
            />
          </Grid>

          <Grid size={{ xs: 6, lg: 2 }}>
            <FormControl size="small" fullWidth>
              <InputLabel id="history-status-label" shrink>Status</InputLabel>
              <Select
                native
                labelId="history-status-label"
                label="Status"
                inputProps={{ 'aria-label': 'Filter by status' }}
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="INTERRUPTED">Interrupted</option>
                <option value="COMPLETED">Completed</option>
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 6, lg: 2 }}>
            <FormControl size="small" fullWidth>
              <InputLabel id="history-difficulty-label" shrink>Difficulty</InputLabel>
              <Select
                native
                labelId="history-difficulty-label"
                label="Difficulty"
                inputProps={{ 'aria-label': 'Filter by difficulty' }}
                value={difficulty}
                onChange={(e) => {
                  setDifficulty(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Difficulties</option>
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 6, lg: 1.5 }}>
            <TextField
              fullWidth
              size="small"
              type="date"
              label="From"
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'aria-label': 'From date' } }}
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
            />
          </Grid>

          <Grid size={{ xs: 6, lg: 1.5 }}>
            <TextField
              fullWidth
              size="small"
              type="date"
              label="To"
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'aria-label': 'To date' } }}
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
            />
          </Grid>
        </Grid>
      </Paper>

      {loading ? (
        <LoadingSpinner label="Loading interview history..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No matching interviews found"
          description="Try broadening your search filters or start a new AI mock interview."
        />
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
          {items.map((item, idx) => (
            <Box key={item.id}>
              {idx > 0 && <Divider />}
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ sm: 'center' }}
                spacing={2}
                sx={{ px: 3, py: 2 }}
              >
                <Box>
                  <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap">
                    <Typography variant="subtitle1" fontWeight={600}>
                      {item.title}
                    </Typography>
                    <Chip
                      size="small"
                      variant="outlined"
                      color={STATUS_COLOR[item.status] || 'default'}
                      label={item.status}
                    />
                  </Stack>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                    {item.jobRole} · {item.interviewType} · {item.difficulty} ·{' '}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </Typography>
                </Box>

                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                  {item.overallScore !== null && item.overallScore !== undefined && (
                    <Chip size="small" color="primary" label={`${item.overallScore}%`} sx={{ mr: 0.5 }} />
                  )}

                  <MuiButton
                    component={Link}
                    to={`/interviews/${item.id}`}
                    variant="outlined"
                    size="small"
                    startIcon={<Play size={14} />}
                    sx={{ borderColor: 'divider', color: 'text.primary' }}
                  >
                    {item.status === 'COMPLETED' ? 'Review Answers' : 'Resume'}
                  </MuiButton>

                  {item.status === 'COMPLETED' && (
                    <MuiButton
                      component={Link}
                      to={`/interviews/${item.id}/report`}
                      variant="contained"
                      size="small"
                      startIcon={<BarChart3 size={14} />}
                    >
                      View Report
                    </MuiButton>
                  )}
                </Stack>
              </Stack>
            </Box>
          ))}

          <Divider />
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 3, py: 1.5 }}>
            <Typography variant="caption" color="text.secondary">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button
                variant="secondary"
                size="small"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} />
                <span>Previous</span>
              </Button>
              <Button
                variant="secondary"
                size="small"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
