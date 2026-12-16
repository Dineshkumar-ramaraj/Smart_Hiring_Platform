import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [executionResult, setExecutionResult] = useState(null);
  const [resultMode, setResultMode] = useState('run');
  const [codeReview, setCodeReview] = useState(null);
  const [reviewUnavailable, setReviewUnavailable] = useState(false);

  const loadProblem = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await codingApi.getProblem(id);
      const data = res.data?.problem;
      setProblem(data);
      const defaultLang = data?.supportedLanguages?.[0] || 'python';
      setLanguage(defaultLang);
      setCode(data?.starterCode?.[defaultLang] || '');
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
    setCode(problem?.starterCode?.[nextLang] || '');
  }

  function handleResetCode() {
    setCode(problem?.starterCode?.[language] || '');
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
      setExecutionResult(res.data);
      toast.success('Sample tests completed');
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
      setCodeReview(submission?.evaluation || null);
      setReviewUnavailable(Boolean(res.data?.reviewUnavailable));
      toast.success(
        submission?.executionStatus === 'ACCEPTED'
          ? 'All test cases passed!'
          : 'Submission evaluated'
      );
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Failed to submit solution'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <LoadingSpinner label="Loading coding workspace..." />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
        <p className="text-sm font-semibold text-rose-800">{error}</p>
        <Button variant="secondary" className="mt-4" onClick={loadProblem}>
          <RefreshCw className="h-4 w-4" />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/coding"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Coding Problems</span>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ProblemPane problem={problem} />
        </div>

        <div className="space-y-6 lg:col-span-7">
          <CodeEditorPane
            languages={problem?.supportedLanguages || ['python', 'javascript', 'java', 'cpp']}
            language={language}
            onLanguageChange={handleLanguageChange}
            code={code}
            onCodeChange={setCode}
            onResetCode={handleResetCode}
            onRun={handleRunSample}
            onSubmit={handleSubmitSolution}
            running={running}
            submitting={submitting}
          />

          <TestResultsPanel result={executionResult} mode={resultMode} />
          <CodeReviewPanel review={codeReview} reviewUnavailable={reviewUnavailable} />
        </div>
      </div>
    </div>
  );
}
