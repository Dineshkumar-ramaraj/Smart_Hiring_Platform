import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import toast from 'react-hot-toast';
import { Moon, Shield, Sun, Trash2 } from 'lucide-react';
import { profileApi } from '../api/profileApi.js';
import { useAuth } from '../hooks/useAuth.js';
import { useColorMode } from '../theme/ThemeContext.jsx';
import { changePasswordSchema } from '../schemas/profileSchemas.js';
import { applyServerValidationErrors, getFriendlyErrorMessage } from '../utils/errorMessage.js';
import FormInput from '../components/common/FormInput.jsx';
import Button from '../components/common/Button.jsx';

export default function SettingsPage() {
  const { setUser } = useAuth();
  const { mode, setColorMode } = useColorMode();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
  });

  const loadSessions = useCallback(async () => {
    try {
      const res = await profileApi.getProfile();
      setSessions(res.data?.sessions || []);
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to load active sessions'));
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function onChangePassword(values) {
    try {
      await profileApi.changePassword(values);
      toast.success('Password updated and other sessions revoked');
      reset();
      loadSessions();
    } catch (error) {
      applyServerValidationErrors(error, setError);
      toast.error(getFriendlyErrorMessage(error, 'Failed to update password'));
    }
  }

  async function handleRevokeSession(sessionId) {
    try {
      await profileApi.revokeSession(sessionId);
      toast.success('Session revoked');
      loadSessions();
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to revoke session'));
    }
  }

  async function handleDeleteAccount() {
    try {
      await profileApi.deleteAccount();
      setUser(null);
      toast.success('Account deleted');
      navigate('/register', { replace: true });
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to delete account'));
    }
  }

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3 }}>
        <Typography variant="h6" fontWeight={700}>
          Appearance
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
          Switch between Dark Studio mode and Light mode across the entire workspace.
        </Typography>
        <ToggleButtonGroup
          value={mode}
          exclusive
          onChange={(_e, next) => {
            if (next) setColorMode(next);
          }}
          size="small"
          aria-label="Color mode"
        >
          <ToggleButton value="dark" sx={{ gap: 1, px: 2.5 }}>
            <Moon size={15} />
            <span>Dark Studio</span>
          </ToggleButton>
          <ToggleButton value="light" sx={{ gap: 1, px: 2.5 }}>
            <Sun size={15} />
            <span>Light</span>
          </ToggleButton>
        </ToggleButtonGroup>
      </Paper>

      <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3 }}>
        <Typography variant="h6" fontWeight={700}>
          Change Password
        </Typography>
        <Box component="form" onSubmit={handleSubmit(onChangePassword)} noValidate sx={{ mt: 2.5, maxWidth: 440 }}>
          <Stack spacing={2}>
            <FormInput
              id="current-password"
              label="Current password"
              type="password"
              error={errors.currentPassword?.message}
              {...register('currentPassword')}
            />
            <FormInput
              id="new-password"
              label="New password"
              type="password"
              error={errors.newPassword?.message}
              {...register('newPassword')}
            />
            <FormInput
              id="confirm-new-password"
              label="Confirm new password"
              type="password"
              error={errors.confirmNewPassword?.message}
              {...register('confirmNewPassword')}
            />
            <Box>
              <Button type="submit" loading={isSubmitting}>
                Update Password
              </Button>
            </Box>
          </Stack>
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
          <Shield size={18} />
          <Typography variant="h6" fontWeight={700}>
            Active Sessions
          </Typography>
        </Stack>

        {loadingSessions ? (
          <Typography variant="body2" color="text.secondary">
            Loading sessions...
          </Typography>
        ) : sessions.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No active sessions recorded.
          </Typography>
        ) : (
          <Stack divider={<Divider />} spacing={1.5}>
            {sessions.map((session) => (
              <Stack
                key={session.id}
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                spacing={2}
                sx={{ py: 0.75 }}
              >
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="body2" fontWeight={600}>
                      {session.userAgent || 'Unknown device'}
                    </Typography>
                    {session.isCurrent && <Chip size="small" color="success" label="Current" />}
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    IP: {session.ipAddress || 'N/A'} · Created:{' '}
                    {new Date(session.createdAt).toLocaleString()}
                  </Typography>
                </Box>
                {!session.isCurrent && (
                  <Button variant="secondary" onClick={() => handleRevokeSession(session.id)}>
                    Revoke
                  </Button>
                )}
              </Stack>
            ))}
          </Stack>
        )}
      </Paper>

      <Alert
        severity="error"
        variant="outlined"
        sx={{ p: 3, borderRadius: 3, display: 'block' }}
      >
        <Typography variant="subtitle1" fontWeight={700}>
          Danger Zone
        </Typography>
        <Typography variant="body2" sx={{ mt: 0.5, mb: 2 }}>
          Permanently delete your account, resumes, interview history, and reports.
        </Typography>

        {!confirmDelete ? (
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={15} />
            <span>Delete Account</span>
          </Button>
        ) : (
          <Stack direction="row" spacing={1.5}>
            <Button variant="danger" onClick={handleDeleteAccount}>
              Confirm Permanent Deletion
            </Button>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
          </Stack>
        )}
      </Alert>
    </Stack>
  );
}
