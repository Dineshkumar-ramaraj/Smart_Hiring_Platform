import { CheckCircle2, Clock, Cpu, XCircle } from 'lucide-react';

export default function TestResultsPanel({ result, mode = 'run' }) {
  if (!result) return null;

  const isAccepted = result.executionStatus === 'ACCEPTED';
  const testResults = result.results || result.testResults || [];

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {mode === 'submit' ? 'Verified Submission Results' : 'Sample Execution Results'}
          </h2>
          <p className="text-xs text-slate-500">
            Passed {result.passedCount} of {result.totalCount} test cases
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            isAccepted
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          {isAccepted ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
          <span>{result.executionStatus}</span>
        </span>
      </div>

      <div className="space-y-3">
        {testResults.map((tr) => (
          <div
            key={tr.testCaseIndex}
            className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-800">
                {tr.isHidden ? `Hidden Test #${tr.testCaseIndex + 1}` : `Sample Test #${tr.testCaseIndex + 1}`}
              </span>

              <div className="flex items-center gap-3 text-slate-500">
                {tr.executionTime !== null && tr.executionTime !== undefined && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {tr.executionTime}s
                  </span>
                )}
                {tr.memoryUsed !== null && tr.memoryUsed !== undefined && (
                  <span className="inline-flex items-center gap-1">
                    <Cpu className="h-3 w-3" />
                    {tr.memoryUsed} KB
                  </span>
                )}
                <span
                  className={`font-semibold ${tr.passed ? 'text-emerald-700' : 'text-rose-700'}`}
                >
                  {tr.status}
                </span>
              </div>
            </div>

            {tr.compileOutput && (
              <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-rose-50 p-2 font-mono text-rose-800">
                Compilation Error: {tr.compileOutput}
              </pre>
            )}

            {!tr.isHidden && tr.stderr && (
              <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-rose-50 p-2 font-mono text-rose-800">
                Stderr: {tr.stderr}
              </pre>
            )}

            {!tr.isHidden && tr.stdout !== null && tr.stdout !== undefined && (
              <div className="mt-2 text-slate-700">
                <span className="font-semibold">Output:</span>{' '}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono">{tr.stdout || '(empty)'}</code>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
