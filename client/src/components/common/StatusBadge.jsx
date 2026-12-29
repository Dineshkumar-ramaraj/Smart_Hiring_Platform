import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';

export default function StatusBadge({ label, status }) {
  const isUp = status === 'up' || status === 'ok';
  const isDegraded = status === 'degraded';

  const color = isUp ? 'success' : isDegraded ? 'warning' : 'error';
  const text = status || 'unknown';

  return (
    <Chip
      size="small"
      variant="outlined"
      color={color}
      label={
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
          <Box
            component="span"
            sx={{
              height: 7,
              width: 7,
              borderRadius: '50%',
              bgcolor: `${color}.main`,
            }}
          />
          <span>
            {label}: <strong>{text}</strong>
          </span>
        </Box>
      }
      sx={{ fontSize: '0.75rem' }}
    />
  );
}
