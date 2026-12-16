import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ResumePage from './ResumePage.jsx';
import { resumeApi } from '../api/resumeApi.js';

describe('ResumePage (Phase 4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows empty state when no resumes exist', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue({
      success: true,
      data: { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
    });

    render(
      <MemoryRouter>
        <ResumePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('No resumes uploaded yet')).toBeInTheDocument();
    });
  });

  it('lists uploaded resumes and triggers AI analysis display', async () => {
    const resumeItem = {
      id: 'res-1',
      originalFileName: 'candidate_resume.pdf',
      fileSize: 20480,
      status: 'UPLOADED',
      extractedText: 'React Node.js PostgreSQL engineer',
      analysis: null,
    };

    vi.spyOn(resumeApi, 'list').mockResolvedValue({
      success: true,
      data: { items: [resumeItem], pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } },
    });
    vi.spyOn(resumeApi, 'getById').mockResolvedValue({
      success: true,
      data: { resume: resumeItem },
    });
    const analyzeSpy = vi.spyOn(resumeApi, 'analyze').mockResolvedValue({
      success: true,
      data: {
        resume: {
          ...resumeItem,
          status: 'ANALYZED',
          analysis: {
            technical_skills: ['React', 'PostgreSQL'],
            programming_languages: ['JavaScript'],
            frameworks: ['React'],
            tools: ['PostgreSQL'],
            projects: [],
            education: [],
            work_experience: [],
            strengths: ['Strong frontend architecture'],
            missing_skills: ['Docker'],
            summary: 'Solid React and PostgreSQL engineering profile.',
          },
        },
      },
    });

    render(
      <MemoryRouter>
        <ResumePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('candidate_resume.pdf')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }));

    await waitFor(() => {
      expect(analyzeSpy).toHaveBeenCalledWith('res-1', '');
      expect(screen.getByText('AI Resume Analysis')).toBeInTheDocument();
      expect(screen.getByText('Strong frontend architecture')).toBeInTheDocument();
      expect(screen.getByText('Docker')).toBeInTheDocument();
    });
  });
});
