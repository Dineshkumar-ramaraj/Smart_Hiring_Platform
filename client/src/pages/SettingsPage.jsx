import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Shield, Trash2 } from 'lucide-react';
import { profileApi } from '../api/profileApi.js';
import { useAuth } from '../hooks/useAuth.js';
import { changePasswordSchema } from '../schemas/profileSchemas.js';
import { applyServerValidationErrors, getFriendlyErrorMessage } from '../utils/errorMessage.js';
import FormInput from '../components/common/FormInput.jsx';
import Button from '../components/common/Button.jsx';

export default function SettingsPage() {
  const { setUser } = useAuth();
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
    } catch {
      toast.error('Failed to load active sessions');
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
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Change Password</h1>
        <form onSubmit={handleSubmit(onChangePassword)} className="mt-5 max-w-md space-y-4" noValidate>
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
          <Button type="submit" loading={isSubmitting}>
            Update Password
          </Button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-bold text-slate-900">Active Sessions</h2>
        </div>

        {loadingSessions ? (
          <p className="mt-4 text-sm text-slate-500">Loading sessions...</p>
        ) : sessions.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No active sessions recorded.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200">
            {sessions.map((session) => (
              <li key={session.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">
                    {session.userAgent || 'Unknown device'}{' '}
                    {session.isCurrent && (
                      <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        Current
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    IP: {session.ipAddress || 'N/A'} · Created:{' '}
                    {new Date(session.createdAt).toLocaleString()}
                  </p>
                </div>
                {!session.isCurrent && (
                  <Button
                    variant="secondary"
                    onClick={() => handleRevokeSession(session.id)}
                  >
                    Revoke
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-rose-200 bg-rose-50/50 p-8">
        <h2 className="text-lg font-bold text-rose-900">Danger Zone</h2>
        <p className="mt-1 text-sm text-rose-700">
          Permanently delete your account, resumes, interview history, and reports.
        </p>

        {!confirmDelete ? (
          <Button
            variant="danger"
            className="mt-4"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete Account</span>
          </Button>
        ) : (
          <div className="mt-4 flex items-center gap-3">
            <Button variant="danger" onClick={handleDeleteAccount}>
              Confirm Permanent Deletion
            </Button>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
