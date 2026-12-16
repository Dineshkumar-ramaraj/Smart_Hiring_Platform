import { useState } from 'react';
import { X } from 'lucide-react';
import { resumeApi } from '../../api/resumeApi.js';

export default function ResumePreviewModal({ resume, onClose }) {
  const [viewMode, setViewMode] = useState('text');

  if (!resume) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">{resume.originalFileName}</h2>
            <p className="text-xs text-slate-500">Private Authenticated Resume Preview</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('text')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                viewMode === 'text'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Extracted Text
            </button>
            <button
              type="button"
              onClick={() => setViewMode('pdf')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                viewMode === 'pdf'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              PDF Viewer
            </button>
            <button
              type="button"
              aria-label="Close preview"
              onClick={onClose}
              className="ml-2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {viewMode === 'text' ? (
            <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 font-sans text-xs leading-relaxed text-slate-800">
              {resume.extractedText || 'No extracted text available.'}
            </pre>
          ) : (
            <iframe
              title={resume.originalFileName}
              src={resumeApi.getFileUrl(resume.id)}
              className="h-[65vh] w-full rounded-xl border border-slate-200"
            />
          )}
        </div>
      </div>
    </div>
  );
}
