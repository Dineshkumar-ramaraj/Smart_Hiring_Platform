import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createInterviewSchema, INTERVIEW_TYPES } from '../../schemas/interviewSchemas.js';
import FormInput from '../common/FormInput.jsx';
import Button from '../common/Button.jsx';

export default function InterviewConfigForm({ resumes = [], onSubmit, submitting = false }) {
  const {
    register,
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

  useEffect(() => {
    if (useResume && resumes.length > 0) {
      setValue('resumeId', resumes[0].id);
    }
  }, [useResume, resumes, setValue]);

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
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormInput
          id="interview-title"
          label="Interview Title"
          placeholder="e.g. Senior Backend Node.js Round"
          error={errors.title?.message}
          {...register('title')}
        />

        <FormInput
          id="interview-role"
          label="Target Job Role"
          placeholder="e.g. Backend Developer"
          error={errors.jobRole?.message}
          {...register('jobRole')}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="interview-type" className="block text-sm font-medium text-slate-700">
            Interview Type
          </label>
          <select
            id="interview-type"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            {...register('interviewType')}
          >
            {INTERVIEW_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="experience-level" className="block text-sm font-medium text-slate-700">
            Experience Level
          </label>
          <select
            id="experience-level"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            {...register('experienceLevel')}
          >
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="difficulty" className="block text-sm font-medium text-slate-700">
            Difficulty
          </label>
          <select
            id="difficulty"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            {...register('difficulty')}
          >
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </select>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <FormInput
          id="duration"
          label="Duration (minutes)"
          type="number"
          min={5}
          max={180}
          error={errors.duration?.message}
          {...register('duration')}
        />

        <FormInput
          id="total-questions"
          label="Number of Questions"
          type="number"
          min={1}
          max={20}
          error={errors.totalQuestions?.message}
          {...register('totalQuestions')}
        />

        <div className="space-y-1.5">
          <label htmlFor="interview-mode" className="block text-sm font-medium text-slate-700">
            Interview Mode
          </label>
          <select
            id="interview-mode"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            {...register('interviewMode')}
          >
            <option value="TEXT">Text</option>
            <option value="VOICE">Voice</option>
            <option value="MIXED">Mixed (Text + Voice)</option>
            <option value="CODING">Coding</option>
          </select>
        </div>
      </div>

      <FormInput
        id="technologies"
        label="Technologies (comma-separated)"
        placeholder="Node.js, PostgreSQL, React, Docker"
        error={errors.technologiesText?.message}
        {...register('technologiesText')}
      />

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            {...register('useResume')}
          />
          <span>Personalize questions using my uploaded resume</span>
        </label>

        {useResume && (
          <div className="mt-3">
            {resumes.length === 0 ? (
              <p className="text-xs text-amber-700">
                No resumes uploaded yet. Upload a PDF in the Resume section first, or uncheck this option.
              </p>
            ) : (
              <select
                aria-label="Select resume"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
                {...register('resumeId')}
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.originalFileName} ({r.status})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="submit" loading={submitting}>
          Create &amp; Start Interview
        </Button>
      </div>
    </form>
  );
}
