import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import MuiButton from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { codingApi } from '../api/codingApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Button from '../components/common/Button.jsx';
import ProblemPane from '../components/coding/ProblemPane.jsx';
import CodeEditorPane from '../components/coding/CodeEditorPane.jsx';
import TestResultsPanel from '../components/coding/TestResultsPanel.jsx';
import CodeReviewPanel from '../components/coding/CodeReviewPanel.jsx';

export default function CodingWorkspacePage() {
  const { id } = useParams();
  const [problem, setProblem] = useState(null);
  const [language, setLanguage] = useState('python');
  const [codeByLang, setCodeByLang] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);
  const [submissionId, setSubmissionId] = useState(null);
  const [resultMode, setResultMode] = useState('run');
  const [codeReview, setCodeReview] = useState(null);
  const [reviewUnavailable, setReviewUnavailable] = useState(false);
  const [retryingReview, setRetryingReview] = useState(false);

  const code = codeByLang[language] ?? problem?.starterCode?.[language] ?? '';

  const loadProblem = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await codingApi.getProblem(id);
      const data = res.data?.problem;
      setProblem(data);
      const defaultLang = data?.supportedLanguages?.[0] || 'python';
      setLanguage(defaultLang);
      setCodeByLang(data?.starterCode ? { ...data.starterCode } : {});
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load coding problem'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProblem();
  }, [loadProblem]);

  function handleLanguageChange(nextLang) {
    setLanguage(nextLang);
    setCodeByLang((prev) =>
      Object.prototype.hasOwnProperty.call(prev, nextLang)
        ? prev
        : { ...prev, [nextLang]: problem?.starterCode?.[nextLang] || '' }
    );
  }

  function handleCodeChange(nextCode) {
    setCodeByLang((prev) => ({ ...prev, [language]: nextCode }));
  }

  function handleResetCode() {
    setCodeByLang((prev) => ({
      ...prev,
      [language]: problem?.starterCode?.[language] || '',
    }));
    toast.success('Reset to starter code');
  }

  async function handleRunSample() {
    setRunning(true);
    setExecutionResult(null);
    setResultMode('run');
    try {
      const res = await codingApi.runCode({
        problemId: id,
        language,
        sourceCode: code,
      });
      const data = res.data;
      setExecutionResult(data);
      if (data?.executionStatus === 'ACCEPTED') {
        toast.success('All sample tests passed!');
      } else if (data?.executionStatus === 'COMPILATION_ERROR') {
        toast.error('Compilation error — check the test output below.');
      } else if (data?.executionStatus === 'RUNTIME_ERROR') {
        toast.error('Runtime error — check stderr output below.');
      } else if (data?.executionStatus === 'TIME_LIMIT_EXCEEDED') {
        toast.error('Time limit exceeded.');
      } else {
        toast.error('Some sample tests failed.');
      }
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Code execution failed'));
    } finally {
      setRunning(false);
    }
  }

  async function handleSubmitSolution() {
    setSubmitting(true);
    setExecutionResult(null);
    setCodeReview(null);
    setSubmissionId(null);
    setReviewUnavailable(false);
    setResultMode('submit');
    try {
      const res = await codingApi.submitCode({
        problemId: id,
        language,
        sourceCode: code,
      });
      const submission = res.data?.submission;
      setExecutionResult(submission);
      setSubmissionId(submission?.id || null);
      setCodeReview(submission?.evaluation || null);
      setReviewUnavailable(Boolean(res.data?.reviewUnavailable));
      if (submission?.executionStatus === 'ACCEPTED') {
        toast.success('All test cases passed!');
      } else {
        toast.error(`Submission finished: ${submission?.executionStatus || 'FAILED'}`);
      }
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Failed to submit solution'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetryReview() {
    if (!submissionId) return;
    setRetryingReview(true);
    try {
      const res = await codingApi.retryReview(submissionId);
      const submission = res.data?.submission;
      setCodeReview(submission?.evaluation || null);
      setReviewUnavailable(Boolean(res.data?.reviewUnavailable));
      if (submission?.evaluation) {
        toast.success('AI code review generated!');
      }
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Unable to generate AI code review right now'));
    } finally {
      setRetryingReview(false);
    }
  }

  if (loading) {
    return <LoadingSpinner label="Loading coding workspace..." />;
  }

  if (error) {
    return (
      <Alert
        severity="error"
        action={
          <Button variant="secondary" onClick={loadProblem}>
            <RefreshCw size={14} />
            <span>Retry</span>
          </Button>
        }
      >
        {error}
      </Alert>
    );
  }

  return (
    <Stack spacing={2.5}>
      <MuiButton
        component={Link}
        to="/coding"
        variant="text"
        size="small"
        startIcon={<ArrowLeft size={16} />}
        sx={{ alignSelf: 'flex-start', color: 'text.secondary' }}
      >
        Back to Coding Problems
      </MuiButton>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 5 }}>
          <ProblemPane problem={problem} />
        </Grid>

        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={2.5}>
            <CodeEditorPane
              languages={problem?.supportedLanguages || ['python', 'javascript', 'java', 'cpp']}
              language={language}
              onLanguageChange={handleLanguageChange}
              code={code}
              onCodeChange={handleCodeChange}
              onResetCode={handleResetCode}
              onRun={handleRunSample}
              onSubmit={handleSubmitSolution}
              running={running}
              submitting={submitting}
            />

            <TestResultsPanel result={executionResult} mode={resultMode} />
            <CodeReviewPanel
              review={codeReview}
              reviewUnavailable={reviewUnavailable}
              onRetry={submissionId ? handleRetryReview : undefined}
              retrying={retryingReview}
            />
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}
