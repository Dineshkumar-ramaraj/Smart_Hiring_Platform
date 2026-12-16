import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { interviewApi } from '../api/interviewApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Button from '../components/common/Button.jsx';
import ScoreSummaryCards from '../components/reports/ScoreSummaryCards.jsx';
import CategoryCharts from '../components/reports/CategoryCharts.jsx';
import LearningRoadmap from '../components/reports/LearningRoadmap.jsx';

export default function InterviewReportPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await interviewApi.getReport(id);
      setData(res.data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load performance report'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (loading) {
    return <LoadingSpinner label="Loading performance report..." />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
        <p className="text-sm font-semibold text-rose-800">{error}</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="secondary" onClick={loadReport}>
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </Button>
          <Link
            to="/history"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Back to History
          </Link>
        </div>
      </div>
    );
  }

  const interview = data?.interview;
  const report = data?.report;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Interview History</span>
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Final Performance Report
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">{interview?.title}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {interview?.jobRole} · {interview?.interviewType} · {interview?.difficulty}
        </p>
        <p className="mt-4 text-sm leading-relaxed text-slate-700">{report?.summary}</p>
      </section>

      <ScoreSummaryCards
        overallScore={report?.overallScore}
        categoryScores={report?.categoryScores}
      />

      <CategoryCharts
        categoryScores={report?.categoryScores}
        questions={interview?.questions || []}
      />

      <div className="grid gap-6 md:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <span>Strengths</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
            {(report?.strengths || []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-800">
            <AlertTriangle className="h-4 w-4" />
            <span>Weaknesses</span>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
            {(report?.weaknesses || []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Missing Concepts</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(report?.missingConcepts || []).length === 0 ? (
              <p className="text-xs text-slate-400">No missing concepts flagged.</p>
            ) : (
              report.missingConcepts.map((concept) => (
                <span
                  key={concept}
                  className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800"
                >
                  {concept}
                </span>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Question-Wise Evaluation</h2>
        <div className="space-y-4">
          {(interview?.questions || []).map((q) => (
            <div key={q.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  Q{q.order}: {q.question}
                </p>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  {Math.round(q.answer?.evaluation?.overallScore ?? 0)}%
                </span>
              </div>
              {q.answer?.answerText && (
                <p className="mt-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">Your Answer:</span>{' '}
                  {q.answer.answerText}
                </p>
              )}
              {q.answer?.evaluation?.improvedAnswer && (
                <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                  <span className="font-semibold text-indigo-700">Suggested Improvement:</span>{' '}
                  {q.answer.evaluation.improvedAnswer}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      <LearningRoadmap
        recommendations={report?.recommendations || []}
        recommendedTopics={report?.recommendedTopics || []}
        learningRoadmap={report?.learningRoadmap || []}
      />
    </div>
  );
}
