import { AlertCircle, Briefcase, CheckCircle2, Code, FolderGit2, GraduationCap, Wrench } from 'lucide-react';

function TagGroup({ title, items = [], tone = 'indigo' }) {
  const toneClass =
    tone === 'emerald'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : tone === 'amber'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-indigo-50 text-indigo-700 border-indigo-200';

  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-slate-400">None identified</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {items.map((item) => (
            <span
              key={item}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${toneClass}`}
            >
              {item}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ResumeAnalysisView({ analysis }) {
  if (!analysis) {
    return null;
  }

  return (
    <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-lg font-bold text-slate-900">AI Resume Analysis</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">{analysis.summary}</p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Code className="h-4 w-4 text-indigo-600" />
            <span>Skills &amp; Stack</span>
          </div>
          <TagGroup title="Technical Skills" items={analysis.technical_skills} />
          <TagGroup title="Programming Languages" items={analysis.programming_languages} />
          <TagGroup title="Frameworks" items={analysis.frameworks} />
          <TagGroup title="Tools" items={analysis.tools} />
        </div>

        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Wrench className="h-4 w-4 text-emerald-600" />
            <span>Strengths &amp; Skill Gaps</span>
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Technical Strengths</span>
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {(analysis.strengths || []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>Missing Skills</span>
            </h3>
            <TagGroup title="" items={analysis.missing_skills} tone="amber" />
          </div>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Briefcase className="h-4 w-4 text-indigo-600" />
            <span>Work Experience</span>
          </div>
          {(analysis.work_experience || []).length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">No work experience extracted</p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {analysis.work_experience.map((exp, idx) => (
                <li key={`${exp.company}-${idx}`} className="border-b border-slate-100 pb-2 last:border-0">
                  <p className="font-semibold text-slate-900">{exp.role || 'Role'}</p>
                  <p className="text-xs text-slate-500">
                    {exp.company} {exp.duration ? `· ${exp.duration}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <FolderGit2 className="h-4 w-4 text-indigo-600" />
            <span>Projects</span>
          </div>
          {(analysis.projects || []).length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">No projects extracted</p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {analysis.projects.map((proj, idx) => (
                <li key={`${proj.name}-${idx}`} className="border-b border-slate-100 pb-2 last:border-0">
                  <p className="font-semibold text-slate-900">{proj.name}</p>
                  {proj.description && (
                    <p className="mt-0.5 text-xs text-slate-600">{proj.description}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <GraduationCap className="h-4 w-4 text-indigo-600" />
            <span>Education</span>
          </div>
          {(analysis.education || []).length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">No education extracted</p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {analysis.education.map((edu, idx) => (
                <li key={`${edu.institution}-${idx}`} className="border-b border-slate-100 pb-2 last:border-0">
                  <p className="font-semibold text-slate-900">{edu.degree || 'Degree'}</p>
                  <p className="text-xs text-slate-500">
                    {edu.institution} {edu.year ? `· ${edu.year}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
