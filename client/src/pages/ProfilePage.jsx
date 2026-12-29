import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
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
    control,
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
    <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3 }}>
      <Typography variant="h5" fontWeight={700}>
        Candidate Profile
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
        Customize your experience level, target roles, and technical stack.
      </Typography>

      <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate sx={{ mt: 3 }}>
        <Stack spacing={2.5} maxWidth={640}>
          <FormInput
            id="profile-name"
            label="Full name"
            error={errors.name?.message}
            {...register('name')}
          />

          <FormControl size="small" fullWidth>
            <InputLabel id="profile-level-label">Experience level</InputLabel>
            <Controller
              name="experienceLevel"
              control={control}
              render={({ field }) => (
                <Select
                  labelId="profile-level-label"
                  id="profile-level"
                  label="Experience level"
                  {...field}
                >
                  <MenuItem value="BEGINNER">Beginner</MenuItem>
                  <MenuItem value="INTERMEDIATE">Intermediate</MenuItem>
                  <MenuItem value="ADVANCED">Advanced</MenuItem>
                </Select>
              )}
            />
          </FormControl>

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

          <TextField
            id="profile-bio"
            label="Short bio"
            multiline
            rows={3}
            fullWidth
            placeholder="Share your background and interview goals..."
            error={Boolean(errors.bio?.message)}
            helperText={errors.bio?.message}
            {...register('bio')}
          />

          <Box>
            <Button type="submit" loading={isSubmitting}>
              Save Profile
            </Button>
          </Box>
        </Stack>
      </Box>
    </Paper>
  );
}
