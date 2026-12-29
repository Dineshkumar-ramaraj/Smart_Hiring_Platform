import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

export default function StudioTransition({
  title = 'Taking you to the interview room',
  subtitle = 'Breathe in confidence, breathe out doubt — you’ve got this!',
}) {
  return (
    <Box
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        bgcolor: '#0b0d12',
        color: '#f1f5f9',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2.5,
        p: 3,
        textAlign: 'center',
      }}
    >
      <Box
        sx={{
          width: 44,
          height: 44,
          border: '3px solid rgba(148, 163, 184, 0.25)',
          borderBottomColor: '#f1f5f9',
          borderLeftColor: '#f1f5f9',
          borderRadius: 1,
          animation: 'spinSquare 1.3s ease-in-out infinite',
          '@keyframes spinSquare': {
            '0%': { transform: 'rotate(0deg)' },
            '50%': { transform: 'rotate(180deg)' },
            '100%': { transform: 'rotate(360deg)' },
          },
        }}
      />
      <Typography variant="h5" fontWeight={600}>
        {title}
      </Typography>
      {subtitle && (
        <Typography variant="body2" sx={{ color: '#94a3b8', maxWidth: 420 }}>
          {subtitle}
        </Typography>
      )}
    </Box>
  );
}
