import { Component } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Button from './Button.jsx';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    if (typeof this.props.onError === 'function') {
      this.props.onError(error, info);
    }
    if (import.meta.env.DEV) {
      console.error('[UI ErrorBoundary]', error);
    }
  }

  handleReset() {
    this.setState({ hasError: false });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  }

  render() {
    if (this.state.hasError) {
      const isRouteLevel = Boolean(this.props.inline);
      return (
        <Box
          sx={{
            display: 'flex',
            minHeight: isRouteLevel ? '50vh' : '100vh',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'background.default',
            p: 3,
          }}
        >
          <Paper
            variant="outlined"
            sx={{ maxWidth: 440, borderRadius: 3, p: 4, textAlign: 'center' }}
          >
            <Typography variant="h6" fontWeight={700}>
              Something went wrong
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              An unexpected UI error occurred. Try again or reload the page to continue.
            </Typography>
            <Stack direction="row" spacing={1.5} justifyContent="center" sx={{ mt: 3 }}>
              <Button variant="secondary" onClick={this.handleReset}>
                Try Again
              </Button>
              <Button onClick={() => window.location.reload()}>Reload Page</Button>
            </Stack>
          </Paper>
        </Box>
      );
    }
    return this.props.children;
  }
}
