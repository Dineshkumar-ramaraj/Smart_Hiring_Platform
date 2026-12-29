import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { Clock, Sparkles, Wifi } from 'lucide-react';
import ThemeToggleButton from '../components/common/ThemeToggleButton.jsx';

export default function InterviewFocusLayout({
  title,
  progressText,
  timerText = null,
  pingInfo = null,
  userInitial = 'Y',
  onSaveAndExit,
  fullBleed = false,
  headerRight = null,
  children,
}) {
  const pingColor =
    pingInfo?.quality === 'Strong'
      ? 'success'
      : pingInfo?.quality === 'Good'
        ? 'warning'
        : pingInfo?.quality === 'Weak' || pingInfo?.quality === 'Offline'
          ? 'error'
          : 'default';

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
        color: 'text.primary',
      }}
    >
      <AppBar
        position="sticky"
        color="inherit"
        sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}
      >
        <Toolbar
          sx={{
            justifyContent: 'space-between',
            px: { xs: 2, md: 3 },
            minHeight: '56px !important',
          }}
        >
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Box
              sx={{
                display: 'flex',
                height: 30,
                width: 30,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 1.5,
                bgcolor: 'primary.main',
                color: '#fff',
              }}
            >
              <Sparkles size={15} />
            </Box>
            <Box>
              <Typography variant="body2" fontWeight={700} lineHeight={1.2}>
                {title || 'Mock Interview'}
              </Typography>
              {progressText && (
                <Typography variant="caption" color="text.secondary" display="block">
                  {progressText}
                </Typography>
              )}
            </Box>
          </Stack>

          {timerText && (
            <Chip
              icon={<Clock size={13} />}
              label={timerText}
              size="small"
              variant="outlined"
              sx={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontWeight: 700,
                borderColor: 'divider',
                px: 0.75,
              }}
            />
          )}

          <Stack direction="row" alignItems="center" spacing={1}>
            {pingInfo && (
              <Chip
                size="small"
                color={pingColor}
                variant="outlined"
                icon={<Wifi size={12} />}
                label={
                  pingInfo.pingMs !== null
                    ? `${pingInfo.quality} · ${pingInfo.pingMs} ms`
                    : pingInfo.quality
                }
                sx={{ display: { xs: 'none', sm: 'inline-flex' }, fontSize: '0.72rem' }}
              />
            )}
            {headerRight}
            <ThemeToggleButton />
            {onSaveAndExit && (
              <Button
                variant="outlined"
                size="small"
                onClick={onSaveAndExit}
                sx={{ borderColor: 'divider', color: 'text.primary' }}
              >
                Save &amp; Exit
              </Button>
            )}
            <Avatar
              sx={{
                width: 28,
                height: 28,
                bgcolor: 'warning.main',
                color: '#0f172a',
                fontSize: '0.72rem',
                fontWeight: 700,
                display: { xs: 'none', sm: 'flex' },
              }}
            >
              {userInitial}
            </Avatar>
          </Stack>
        </Toolbar>
      </AppBar>

      {fullBleed ? (
        <Box component="main" sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {children}
        </Box>
      ) : (
        <Box component="main" sx={{ flex: 1, mx: 'auto', width: '100%', maxWidth: 1080, px: 3, py: 4 }}>
          {children}
        </Box>
      )}
    </Box>
  );
}
