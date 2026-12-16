import { Loader2, MessageSquare } from 'lucide-react';

export default function QuestionCard({
  questionNumber,
  totalQuestions,
  questionText,
  category,
  difficulty,
  isFollowUp,
  streaming = false,
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <MessageSquare className="h-4 w-4" />
          </span>
          <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            Question {questionNumber} of {totalQuestions}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {category && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              {category}
            </span>
          )}
          {difficulty && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">
              {difficulty}
            </span>
          )}
          {isFollowUp && (
            <span className="rounded-full bg-violet-50 px-2.5 py-1 font-medium text-violet-700">
              Follow-Up
            </span>
          )}
        </div>
      </div>

      <div className="mt-4">
        {streaming && !questionText ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            <span>Generating personalized question...</span>
          </div>
        ) : (
          <p className="text-lg font-medium leading-relaxed text-slate-900">
            {questionText}
            {streaming && (
              <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-indigo-600 align-middle" />
            )}
          </p>
        )}
      </div>
    </section>
  );
}
