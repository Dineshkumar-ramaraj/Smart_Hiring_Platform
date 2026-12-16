import Editor from '@monaco-editor/react';
import { Play, RotateCcw, Send } from 'lucide-react';
import Button from '../common/Button.jsx';

const LANGUAGE_LABELS = {
  python: 'Python',
  javascript: 'JavaScript (Node.js)',
  java: 'Java',
  cpp: 'C++',
  typescript: 'TypeScript',
  go: 'Go',
};

export default function CodeEditorPane({
  languages = ['python', 'javascript', 'java', 'cpp'],
  language,
  onLanguageChange,
  code,
  onCodeChange,
  onResetCode,
  onRun,
  onSubmit,
  running = false,
  submitting = false,
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center gap-3">
          <label htmlFor="code-language" className="text-xs font-semibold text-slate-600">
            Language
          </label>
          <select
            id="code-language"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 outline-none focus:border-indigo-500"
          >
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang] || lang}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onResetCode}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            loading={running}
            disabled={submitting}
            onClick={onRun}
          >
            <Play className="h-3.5 w-3.5 text-indigo-600" />
            <span>Run Sample</span>
          </Button>
          <Button loading={submitting} disabled={running} onClick={onSubmit}>
            <Send className="h-3.5 w-3.5" />
            <span>Submit Solution</span>
          </Button>
        </div>
      </div>

      <div className="h-[420px] w-full">
        <Editor
          height="100%"
          language={language}
          value={code}
          theme="vs-light"
          onChange={(val) => onCodeChange(val ?? '')}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
          }}
        />
      </div>
    </section>
  );
}
