import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('@monaco-editor/react', () => ({
  default: ({ value, onChange }) => (
    <textarea
      aria-label="Monaco Code Editor"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

import CodingWorkspacePage from './CodingWorkspacePage.jsx';
import { codingApi } from '../api/codingApi.js';

describe('CodingWorkspacePage (Phase 7)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads coding problem, runs sample tests, and submits for AI code review', async () => {
    vi.spyOn(codingApi, 'getProblem').mockResolvedValue({
      data: {
        problem: {
          id: 'prob-1',
          title: 'Two Sum',
          category: 'Arrays & Hashing',
          difficulty: 'BEGINNER',
          description: 'Find two indices that sum to target.',
          supportedLanguages: ['python', 'javascript'],
          sampleTestCases: [{ input: '4 9\n2 7 11 15', expectedOutput: '0 1' }],
          constraints: ['2 <= N <= 10^4'],
          starterCode: { python: 'print("0 1")', javascript: 'console.log("0 1")' },
        },
      },
    });

    const runSpy = vi.spyOn(codingApi, 'runCode').mockResolvedValue({
      data: {
        executionStatus: 'ACCEPTED',
        passedCount: 1,
        totalCount: 1,
        results: [
          {
            testCaseIndex: 0,
            isHidden: false,
            status: 'ACCEPTED',
            stdout: '0 1',
            passed: true,
            executionTime: 0.01,
            memoryUsed: 9000,
          },
        ],
      },
    });

    const submitSpy = vi.spyOn(codingApi, 'submitCode').mockResolvedValue({
      data: {
        submission: {
          id: 'sub-1',
          executionStatus: 'ACCEPTED',
          passedCount: 2,
          totalCount: 2,
          testResults: [
            { testCaseIndex: 0, isHidden: false, status: 'ACCEPTED', stdout: '0 1', passed: true },
            { testCaseIndex: 1, isHidden: true, status: 'ACCEPTED', stdout: null, passed: true },
          ],
          evaluation: {
            code_quality_score: 90,
            correctness_analysis: 'Verified execution passed all 2/2 test cases.',
            time_complexity: 'O(n)',
            space_complexity: 'O(n)',
            bugs: [],
            optimization_suggestions: ['Clean hash map lookup'],
            best_practices: ['Good readability'],
            improved_approach: 'Single-pass hash map.',
            follow_up_questions: ['What if array is sorted?'],
          },
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/coding/prob-1']}>
        <Routes>
          <Route path="/coding/:id" element={<CodingWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Two Sum')).toBeInTheDocument();
      expect(screen.getByLabelText('Monaco Code Editor')).toHaveValue('print("0 1")');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Run Sample' }));
    await waitFor(() => {
      expect(runSpy).toHaveBeenCalled();
      expect(screen.getByText('Sample Execution Results')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Submit Solution' }));
    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalled();
      expect(screen.getByText('AI Code Review')).toBeInTheDocument();
      expect(screen.getByText('Quality Score: 90 / 100')).toBeInTheDocument();
    });
  });
});
