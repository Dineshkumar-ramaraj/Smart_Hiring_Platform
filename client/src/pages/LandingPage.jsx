import { useEffect, useState } from 'react';
import { Code2, FileText, Mic, Server, ShieldCheck } from 'lucide-react';
import { fetchHealthStatus } from '../api/healthApi.js';
import StatusBadge from '../components/common/StatusBadge.jsx';

const PLATFORM_PILLARS = [
  {
    icon: FileText,
    title: 'Resume Intelligence',
    description: 'Upload PDF resumes for secure text extraction and AI skill-gap analysis.',
  },
  {
    icon: Mic,
    title: 'Adaptive AI & Voice Interviews',
    description: 'Real-time SSE interview streaming with Web Speech recognition and synthesis.',
  },
  {
    icon: Code2,
    title: 'Sandboxed Coding Practice',
    description: 'Monaco Editor paired with Judge0 multi-language execution and AI code reviews.',
  },
  {
    icon: ShieldCheck,
    title: 'Hybrid Data Integrity',
    description: 'PostgreSQL source of truth with Prisma, complemented by MongoDB AI telemetry.',
  },
];

export default function LandingPage() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadHealth() {
      try {
        const res = await fetchHealthStatus();
        if (active) {
          setHealth(res.data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Backend API unreachable');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHealth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            AI-Powered Interview &amp; Coding Preparation
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Practice Technical, HR, and Coding Interviews with Real-Time AI Feedback
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Built on a three-service architecture connecting React 19, an Express API gateway
            with PostgreSQL &amp; MongoDB, and a FastAPI AI microservice.
          </p>
        </div>

        <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Server className="h-4 w-4 text-indigo-600" />
            <span>Live Service Connectivity</span>
          </div>

          {loading ? (
            <p className="mt-3 text-sm text-slate-500">Checking backend health...</p>
          ) : error ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <StatusBadge label="Express API" status="down" />
              <span className="text-xs text-slate-500">
                Start the Express server on port 5000 to verify live connectivity ({error}).
              </span>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2.5">
              <StatusBadge label="Express API" status={health?.status} />
              <StatusBadge label="PostgreSQL" status={health?.databases?.postgres?.status} />
              <StatusBadge label="MongoDB" status={health?.databases?.mongo?.status} />
              <StatusBadge label="FastAPI AI" status={health?.aiService?.status} />
            </div>
          )}
        </div>
      </section>

      <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PLATFORM_PILLARS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
