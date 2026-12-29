import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import MuiLink from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import toast from 'react-hot-toast';
import { registerSchema } from '../schemas/authSchemas.js';
import { useAuth } from '../hooks/useAuth.js';
import { applyServerValidationErrors, getFriendlyErrorMessage } from '../utils/errorMessage.js';
import FormInput from '../components/common/FormInput.jsx';
import Button from '../components/common/Button.jsx';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  async function onSubmit(values) {
    try {
      await registerUser(values);
      toast.success('Account created successfully!');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      applyServerValidationErrors(error, setError);
      const message = getFriendlyErrorMessage(
        error,
        'Unable to create your account right now. Please try again in a moment.'
      );
      setError('root', { message });
      toast.error(message);
    }
  }

  return (
    <Container maxWidth="xs" sx={{ minHeight: 'calc(100vh - 140px)', display: 'flex', alignItems: 'center', py: 6 }}>
      <Paper variant="outlined" sx={{ width: '100%', p: 4, borderRadius: 3 }}>
        <Typography variant="h5" fontWeight={700}>
          Create your account
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          Start practicing personalized technical and coding interviews.
        </Typography>

        <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate sx={{ mt: 3 }}>
          <Stack spacing={2.25}>
            {errors.root?.message && <Alert severity="error">{errors.root.message}</Alert>}

            <FormInput
              id="register-name"
              label="Full name"
              type="text"
              autoComplete="name"
              placeholder="Ada Lovelace"
              error={errors.name?.message}
              {...register('name')}
            />

            <FormInput
              id="register-email"
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="ada@example.com"
              error={errors.email?.message}
              {...register('email')}
            />

            <FormInput
              id="register-password"
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Min 8 chars, upper, lower & digit"
              error={errors.password?.message}
              {...register('password')}
            />

            <FormInput
              id="register-confirm-password"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <Button type="submit" loading={isSubmitting} fullWidth size="large">
              Create Account
            </Button>
          </Stack>
        </Box>

        <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ mt: 3 }}>
          Already have an account?{' '}
          <MuiLink component={Link} to="/login" fontWeight={600} underline="hover">
            Sign in
          </MuiLink>
        </Typography>
      </Paper>
    </Container>
  );
}
