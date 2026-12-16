import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart2,
  CheckCircle2,
  Code2,
  FileText,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { analyticsApi } from '../api/analyticsApi.js';
import { useAuth } from '../hooks/useAuth.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Button from '../components/common/Button.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import PerformanceCharts from '../components/dashboard/PerformanceCharts.jsx';
import RecentInterviewsTable from '../components/dashboard/RecentInterviewsTable.jsx';
import SkillInsightsPanel from '../components/dashboard/SkillInsightsPanel.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await analyticsApi.getOverview();
      setOverview(res.data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading) {
    return <LoadingSpinner label="Loading your analytics..." />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
        <p className="text-sm font-semibold text-rose-800">{error}</p>
        <Button variant="secondary" className="mt-4" onClick={loadOverview}>
          <RefreshCw className="h-4 w-4" />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  const summary = overview?.summary || {};
  const resumeStatus = summary.resumeStatus;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Candidate Overview
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Welcome back, {user?.name || 'Candidate'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Track your interview readiness, coding accuracy, and skill progression.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-700">
                <FileText className="h-4 w-4 text-indigo-600" />
                <span>Resume Status:</span>
                <span className="text-indigo-700">
                  {resumeStatus ? `${resumeStatus.status} (${resumeStatus.fileName})` : 'Not uploaded'}
                </span>
              </div>
            </div>

            <Link
              to="/analytics"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <BarChart2 className="h-4 w-4" />
              <span>Detailed Analytics</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Interviews"
          value={summary.totalInterviews ?? 0}
          subtitle="All created sessions"
          icon={Layers}
          accent="indigo"
        />
        <StatCard
          title="Completed Interviews"
          value={summary.completedInterviews ?? 0}
          subtitle="Evaluated & finalized"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Average Score"
          value={`${summary.averageScore ?? 0}%`}
          subtitle="Across completed interviews"
          icon={Award}
          accent="violet"
        />
        <StatCard
          title="Coding Accuracy"
          value={`${summary.codingAccuracy ?? 0}%`}
          subtitle={`${summary.codingAcceptedSubmissions ?? 0}/${summary.codingTotalSubmissions ?? 0} accepted`}
          icon={Code2}
          accent="amber"
        />
      </section>

      <PerformanceCharts
        scoreTrend={overview?.scoreTrend || []}
        skillPerformance={overview?.skillPerformance || []}
      />

      <RecentInterviewsTable interviews={overview?.recentInterviews || []} />

      <SkillInsightsPanel
        strongAreas={overview?.strongAreas || []}
        weakAreas={overview?.weakAreas || []}
        learningRecommendations={overview?.learningRecommendations || []}
      />
    </div>
  );
}
