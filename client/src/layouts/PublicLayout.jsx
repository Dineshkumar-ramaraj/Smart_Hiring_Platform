import { Link } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import ThemeToggleButton from '../components/common/ThemeToggleButton.jsx';

export default function PublicLayout({ children }) {
  const { isAuthenticated } = useAuth();

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        bgcolor: 'background.default',
      }}
    >
      <AppBar
        position="sticky"
        color="inherit"
        sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}
      >
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ justifyContent: 'space-between', py: 0.5 }}>
            <Box
              component={Link}
              to="/"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                color: 'text.primary',
                textDecoration: 'none',
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  height: 36,
                  width: 36,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 2,
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                }}
              >
                <Sparkles size={18} />
              </Box>
              <Typography variant="h6" fontWeight={700} fontSize="1.05rem">
                AI Mock Practice
              </Typography>
            </Box>

            <Stack direction="row" alignItems="center" spacing={1.25}>
              <ThemeToggleButton />
              {isAuthenticated ? (
                <Button component={Link} to="/dashboard" variant="contained" size="small">
                  Go to Dashboard
                </Button>
              ) : (
                <>
                  <Button
                    component={Link}
                    to="/login"
                    variant="text"
                    size="small"
                    sx={{ color: 'text.primary' }}
                  >
                    Sign In
                  </Button>
                  <Button component={Link} to="/register" variant="contained" size="small">
                    Get Started
                  </Button>
                </>
              )}
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>

      <Box component="main" sx={{ flex: 1 }}>
        {children}
      </Box>

      <Box
        component="footer"
        sx={{
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          py: 2.5,
          textAlign: 'center',
        }}
      >
        <Typography variant="caption" color="text.secondary">
          AI Mock Practice — Modular Three-Service Interview &amp; Coding Practice Studio
        </Typography>
      </Box>
    </Box>
  );
}
