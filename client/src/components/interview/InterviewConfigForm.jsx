import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { createInterviewSchema, INTERVIEW_TYPES } from '../../schemas/interviewSchemas.js';
import FormInput from '../common/FormInput.jsx';
import Button from '../common/Button.jsx';

export default function InterviewConfigForm({ resumes = [], onSubmit, submitting = false }) {
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createInterviewSchema),
    mode: 'onBlur',
    defaultValues: {
      title: '',
      jobRole: '',
      interviewType: 'Technical Interview',
      experienceLevel: 'INTERMEDIATE',
      difficulty: 'INTERMEDIATE',
      duration: 30,
      totalQuestions: 5,
      technologiesText: '',
      useResume: false,
      resumeId: '',
      interviewMode: 'TEXT',
    },
  });

  const useResume = watch('useResume');
  const selectedResumeId = watch('resumeId');

  useEffect(() => {
    if (useResume && resumes.length > 0) {
      const hasValidSelection = resumes.some((r) => r.id === selectedResumeId);
      if (!hasValidSelection) {
        setValue('resumeId', resumes[0].id);
      }
    }
  }, [useResume, resumes, selectedResumeId, setValue]);

  function handleFormSubmit(values) {
    const technologies = (values.technologiesText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSubmit({
      title: values.title,
      jobRole: values.jobRole,
      interviewType: values.interviewType,
      experienceLevel: values.experienceLevel,
      difficulty: values.difficulty,
      duration: Number(values.duration),
      totalQuestions: Number(values.totalQuestions),
      technologies,
      useResume: Boolean(values.useResume && values.resumeId),
      resumeId: values.useResume && values.resumeId ? values.resumeId : null,
      interviewMode: values.interviewMode,
    });
  }

  return (
    <Box component="form" onSubmit={handleSubmit(handleFormSubmit)} noValidate>
      <Stack spacing={2.5}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <FormInput
              id="interview-title"
              label="Interview Title"
              placeholder="e.g. Senior Backend Node.js Round"
              error={errors.title?.message}
              {...register('title')}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <FormInput
              id="interview-role"
              label="Target Job Role"
              placeholder="e.g. Backend Developer"
              error={errors.jobRole?.message}
              {...register('jobRole')}
            />
          </Grid>
        </Grid>

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl size="small" fullWidth>
              <InputLabel id="interview-type-label">Interview Type</InputLabel>
              <Controller
                name="interviewType"
                control={control}
                render={({ field }) => (
                  <Select labelId="interview-type-label" id="interview-type" label="Interview Type" {...field}>
                    {INTERVIEW_TYPES.map((type) => (
                      <MenuItem key={type} value={type}>
                        {type}
                      </MenuItem>
                    ))}
                  </Select>
                )}
              />
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl size="small" fullWidth>
              <InputLabel id="experience-level-label">Experience Level</InputLabel>
              <Controller
                name="experienceLevel"
                control={control}
                render={({ field }) => (
                  <Select labelId="experience-level-label" id="experience-level" label="Experience Level" {...field}>
                    <MenuItem value="BEGINNER">Beginner</MenuItem>
                    <MenuItem value="INTERMEDIATE">Intermediate</MenuItem>
                    <MenuItem value="ADVANCED">Advanced</MenuItem>
                  </Select>
                )}
              />
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl size="small" fullWidth>
              <InputLabel id="difficulty-label">Difficulty</InputLabel>
              <Controller
                name="difficulty"
                control={control}
                render={({ field }) => (
                  <Select labelId="difficulty-label" id="difficulty" label="Difficulty" {...field}>
                    <MenuItem value="BEGINNER">Beginner</MenuItem>
                    <MenuItem value="INTERMEDIATE">Intermediate</MenuItem>
                    <MenuItem value="ADVANCED">Advanced</MenuItem>
                  </Select>
                )}
              />
            </FormControl>
          </Grid>
        </Grid>

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormInput
              id="duration"
              label="Duration (minutes)"
              type="number"
              inputProps={{ min: 5, max: 180 }}
              error={errors.duration?.message}
              {...register('duration')}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormInput
              id="total-questions"
              label="Number of Questions"
              type="number"
              inputProps={{ min: 1, max: 20 }}
              error={errors.totalQuestions?.message}
              {...register('totalQuestions')}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl size="small" fullWidth>
              <InputLabel id="interview-mode-label">Interview Mode</InputLabel>
              <Controller
                name="interviewMode"
                control={control}
                render={({ field }) => (
                  <Select labelId="interview-mode-label" id="interview-mode" label="Interview Mode" {...field}>
                    <MenuItem value="TEXT">Text</MenuItem>
                    <MenuItem value="VOICE">Voice</MenuItem>
                    <MenuItem value="MIXED">Mixed (Text + Voice)</MenuItem>
                    <MenuItem value="CODING">Coding (Shared Editor)</MenuItem>
                  </Select>
                )}
              />
            </FormControl>
          </Grid>
        </Grid>

        <FormInput
          id="technologies"
          label="Technologies (comma-separated)"
          placeholder="Node.js, PostgreSQL, React, Docker"
          error={errors.technologiesText?.message}
          {...register('technologiesText')}
        />

        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: 'background.default' }}>
          <FormControlLabel
            control={<Checkbox {...register('useResume')} />}
            label="Personalize questions using my uploaded resume"
          />

          {useResume && (
            <Box sx={{ mt: 1.5 }}>
              {resumes.length === 0 ? (
                <Typography variant="caption" color="warning.main">
                  No resumes uploaded yet. Upload a PDF in the Resume section first, or uncheck this option.
                </Typography>
              ) : (
                <FormControl size="small" fullWidth>
                  <InputLabel id="select-resume-label">Select resume</InputLabel>
                  <Controller
                    name="resumeId"
                    control={control}
                    render={({ field }) => (
                      <Select labelId="select-resume-label" label="Select resume" inputProps={{ 'aria-label': 'Select resume' }} {...field}>
                        {resumes.map((r) => (
                          <MenuItem key={r.id} value={r.id}>
                            {r.originalFileName} ({r.status})
                          </MenuItem>
                        ))}
                      </Select>
                    )}
                  />
                </FormControl>
              )}
            </Box>
          )}
        </Paper>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button type="submit" loading={submitting} size="large">
            Create &amp; Start Interview
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
