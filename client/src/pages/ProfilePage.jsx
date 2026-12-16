import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { profileApi } from '../api/profileApi.js';
import { useAuth } from '../hooks/useAuth.js';
import { updateProfileSchema } from '../schemas/profileSchemas.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import FormInput from '../components/common/FormInput.jsx';
import Button from '../components/common/Button.jsx';

export default function ProfilePage() {
  const { user, setUser } = useAuth();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: '',
      experienceLevel: 'INTERMEDIATE',
      preferredRolesText: '',
      technicalSkillsText: '',
      bio: '',
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        name: user.name || '',
        experienceLevel: user.profile?.experienceLevel || 'INTERMEDIATE',
        preferredRolesText: (user.profile?.preferredRoles || []).join(', '),
        technicalSkillsText: (user.profile?.technicalSkills || []).join(', '),
        bio: user.profile?.bio || '',
      });
    }
  }, [user, reset]);

  async function onSubmit(values) {
    try {
      const preferredRoles = (values.preferredRolesText || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      const technicalSkills = (values.technicalSkillsText || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      const res = await profileApi.updateProfile({
        name: values.name,
        experienceLevel: values.experienceLevel,
        preferredRoles,
        technicalSkills,
        bio: values.bio || null,
      });

      setUser(res.data?.user);
      toast.success('Profile updated');
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to update profile'));
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">Candidate Profile</h1>
      <p className="mt-1 text-sm text-slate-600">
        Customize your experience level, target roles, and technical stack.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
        <FormInput
          id="profile-name"
          label="Full name"
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="space-y-1.5">
          <label htmlFor="profile-level" className="block text-sm font-medium text-slate-700">
            Experience level
          </label>
          <select
            id="profile-level"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            {...register('experienceLevel')}
          >
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </select>
        </div>

        <FormInput
          id="profile-roles"
          label="Preferred job roles (comma-separated)"
          placeholder="Full Stack Developer, Backend Engineer"
          error={errors.preferredRolesText?.message}
          {...register('preferredRolesText')}
        />

        <FormInput
          id="profile-skills"
          label="Technical skills (comma-separated)"
          placeholder="React, Node.js, PostgreSQL, Python"
          error={errors.technicalSkillsText?.message}
          {...register('technicalSkillsText')}
        />

        <div className="space-y-1.5">
          <label htmlFor="profile-bio" className="block text-sm font-medium text-slate-700">
            Short bio
          </label>
          <textarea
            id="profile-bio"
            rows={3}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            placeholder="Share your background and interview goals..."
            {...register('bio')}
          />
          {errors.bio?.message && (
            <p className="text-xs font-medium text-rose-600">{errors.bio.message}</p>
          )}
        </div>

        <Button type="submit" loading={isSubmitting}>
          Save Profile
        </Button>
      </form>
    </div>
  );
}
