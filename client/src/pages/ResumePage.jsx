import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, FileText, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { resumeApi } from '../api/resumeApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import ResumeUploader from '../components/resume/ResumeUploader.jsx';
import ResumeAnalysisView from '../components/resume/ResumeAnalysisView.jsx';
import ResumePreviewModal from '../components/resume/ResumePreviewModal.jsx';

export default function ResumePage() {
  const replaceInputRef = useRef(null);
  const [resumes, setResumes] = useState([]);
  const [selectedResume, setSelectedResume] = useState(null);
  const [previewResume, setPreviewResume] = useState(null);
  const [replaceTargetId, setReplaceTargetId] = useState(null);
  const [targetRole, setTargetRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);

  const loadResumes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await resumeApi.list();
      const items = res.data?.items || [];
      setResumes(items);
      if (items.length > 0 && !selectedResume) {
        const detailRes = await resumeApi.getById(items[0].id);
        setSelectedResume(detailRes.data?.resume || null);
      }
    } catch {
      toast.error('Unable to load resumes');
    } finally {
      setLoading(false);
    }
  }, [selectedResume]);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  async function handleUpload(file) {
    setUploading(true);
    try {
      const res = await resumeApi.upload(file);
      const created = res.data?.resume;
      toast.success('Resume uploaded');
      setSelectedResume(created);
      await loadResumes();
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to upload resume'));
    } finally {
      setUploading(false);
    }
  }

  async function handleSelect(id) {
    try {
      const res = await resumeApi.getById(id);
      setSelectedResume(res.data?.resume || null);
    } catch {
      toast.error('Failed to load resume details');
    }
  }

  async function handlePreview(id) {
    try {
      const res = await resumeApi.getById(id);
      setPreviewResume(res.data?.resume || null);
    } catch {
      toast.error('Failed to preview resume');
    }
  }

  async function handleAnalyze(id) {
    setAnalyzingId(id);
    try {
      const res = await resumeApi.analyze(id, targetRole);
      const analyzed = res.data?.resume;
      setSelectedResume(analyzed);
      setResumes((prev) => prev.map((r) => (r.id === id ? { ...r, ...analyzed } : r)));
      toast.success('AI resume analysis complete');
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'AI resume analysis failed'));
    } finally {
      setAnalyzingId(null);
    }
  }

  function triggerReplace(id) {
    setReplaceTargetId(id);
    replaceInputRef.current?.click();
  }

  async function handleReplaceFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !replaceTargetId) return;

    try {
      const res = await resumeApi.replace(replaceTargetId, file);
      const updated = res.data?.resume;
      toast.success('Resume replaced');
      if (selectedResume?.id === replaceTargetId) {
        setSelectedResume(updated);
      }
      await loadResumes();
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to replace resume'));
    } finally {
      setReplaceTargetId(null);
    }
  }

  async function handleDelete(id) {
    try {
      await resumeApi.remove(id);
      toast.success('Resume deleted');
      if (selectedResume?.id === id) {
        setSelectedResume(null);
      }
      setResumes((prev) => prev.filter((r) => r.id !== id));
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to delete resume'));
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Resume Management</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload your PDF resume, preview extracted text, and run AI skill-gap analysis.
        </p>
      </section>

      <ResumeUploader onUpload={handleUpload} uploading={uploading} />

      <input
        ref={replaceInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={handleReplaceFile}
      />

      {loading ? (
        <LoadingSpinner label="Loading resumes..." />
      ) : resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resumes uploaded yet"
          description="Upload a PDF resume above to unlock AI skill extraction and resume-tailored mock interviews."
        />
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Your Resumes</h2>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="Optional target role (e.g. Backend Engineer)"
              className="w-72 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div className="divide-y divide-slate-200">
            {resumes.map((resume) => (
              <div
                key={resume.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5"
              >
                <button
                  type="button"
                  onClick={() => handleSelect(resume.id)}
                  className="text-left hover:text-indigo-600"
                >
                  <p className="text-sm font-semibold text-slate-900">
                    {resume.originalFileName}
                  </p>
                  <p className="text-xs text-slate-500">
                    Status: <span className="font-medium text-indigo-600">{resume.status}</span> ·{' '}
                    {(resume.fileSize / 1024).toFixed(1)} KB
                  </p>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" onClick={() => handlePreview(resume.id)}>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </Button>
                  <Button variant="secondary" onClick={() => triggerReplace(resume.id)}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Replace</span>
                  </Button>
                  <Button
                    loading={analyzingId === resume.id}
                    onClick={() => handleAnalyze(resume.id)}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Analyze</span>
                  </Button>
                  <Button variant="danger" onClick={() => handleDelete(resume.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {selectedResume?.analysis && <ResumeAnalysisView analysis={selectedResume.analysis} />}

      <ResumePreviewModal resume={previewResume} onClose={() => setPreviewResume(null)} />
    </div>
  );
}
