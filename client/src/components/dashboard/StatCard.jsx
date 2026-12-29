import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

const ACCENT_STYLES = {
  indigo: { bgcolor: 'rgba(99, 102, 241, 0.14)', color: 'secondary.light' },
  emerald: { bgcolor: 'rgba(16, 185, 129, 0.14)', color: 'success.main' },
  amber: { bgcolor: 'rgba(245, 158, 11, 0.14)', color: 'warning.main' },
  violet: { bgcolor: 'rgba(139, 92, 246, 0.14)', color: '#a78bfa' },
};

export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'indigo' }) {
  const accentSx = ACCENT_STYLES[accent] || ACCENT_STYLES.indigo;

  return (
    <Card>
      <CardContent sx={{ p: 2.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
          <Box>
            <Typography variant="caption" fontWeight={600} color="text.secondary">
              {title}
            </Typography>
            <Typography variant="h4" fontWeight={700} sx={{ mt: 0.75 }}>
              {value}
            </Typography>
            {subtitle && (
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {Icon && (
            <Box
              sx={{
                display: 'flex',
                height: 40,
                width: 40,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 2,
                ...accentSx,
              }}
            >
              <Icon size={19} />
            </Box>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
