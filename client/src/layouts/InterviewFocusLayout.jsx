import { Sparkles } from 'lucide-react';

export default function InterviewFocusLayout({ title, progressText, onSaveAndExit, children }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">{title || 'Mock Interview'}</p>
              {progressText && <p className="text-xs text-slate-500">{progressText}</p>}
            </div>
          </div>

          {onSaveAndExit && (
            <button
              type="button"
              onClick={onSaveAndExit}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Save &amp; Exit
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">{children}</main>
    </div>
  );
}
