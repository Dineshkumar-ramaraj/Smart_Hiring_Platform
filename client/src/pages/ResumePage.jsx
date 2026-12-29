import { useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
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
  const selectedIdRef = useRef(null);
  const [resumes, setResumes] = useState([]);
  const [selectedResume, setSelectedResume] = useState(null);
  const [previewResume, setPreviewResume] = useState(null);
  const [replaceTargetId, setReplaceTargetId] = useState(null);
  const [targetRole, setTargetRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);

  useEffect(() => {
    selectedIdRef.current = selectedResume?.id || null;
  }, [selectedResume]);

  const loadResumes = useCallback(async ({ autoSelectFirst = false } = {}) => {
    setLoading(true);
    try {
      const res = await resumeApi.list();
      const items = res.data?.items || [];
      setResumes(items);
      if (autoSelectFirst && items.length > 0 && !selectedIdRef.current) {
        const detailRes = await resumeApi.getById(items[0].id);
        setSelectedResume(detailRes.data?.resume || null);
      }
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Unable to load resumes'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResumes({ autoSelectFirst: true });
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
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to load resume details'));
    }
  }

  async function handlePreview(id) {
    try {
      const res = await resumeApi.getById(id);
      setPreviewResume(res.data?.resume || null);
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to preview resume'));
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
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Typography variant="h5" fontWeight={700}>
          Resume Management
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Upload your PDF resume, preview extracted text, and run AI skill-gap analysis.
        </Typography>
      </Paper>

      <ResumeUploader onUpload={handleUpload} uploading={uploading} />

      <input
        ref={replaceInputRef}
        type="file"
        accept="application/pdf,.pdf"
        style={{ display: 'none' }}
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
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2} sx={{ mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={600}>
              Your Resumes
            </Typography>
            <TextField
              size="small"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="Optional target role (e.g. Backend Engineer)"
              sx={{ width: { xs: '100%', sm: 290 } }}
            />
          </Stack>

          <Stack divider={<Divider />} spacing={1.5}>
            {resumes.map((resume) => (
              <Stack
                key={resume.id}
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ sm: 'center' }}
                spacing={2}
                sx={{ py: 1 }}
              >
                <Box
                  component="button"
                  type="button"
                  onClick={() => handleSelect(resume.id)}
                  sx={{ textAlign: 'left', background: 'none', border: 0, cursor: 'pointer', p: 0, color: 'inherit' }}
                >
                  <Typography variant="body2" fontWeight={600}>
                    {resume.originalFileName}
                  </Typography>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                    <Chip size="small" variant="outlined" color="primary" label={resume.status} />
                    <Typography variant="caption" color="text.secondary">
                      {(resume.fileSize / 1024).toFixed(1)} KB
                    </Typography>
                  </Stack>
                </Box>

                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Button variant="secondary" size="small" onClick={() => handlePreview(resume.id)}>
                    <Eye size={14} />
                    <span>Preview</span>
                  </Button>
                  <Button variant="secondary" size="small" onClick={() => triggerReplace(resume.id)}>
                    <RefreshCw size={14} />
                    <span>Replace</span>
                  </Button>
                  <Button size="small" loading={analyzingId === resume.id} onClick={() => handleAnalyze(resume.id)}>
                    <Sparkles size={14} />
                    <span>Analyze</span>
                  </Button>
                  <Button variant="danger" size="small" onClick={() => handleDelete(resume.id)}>
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </Button>
                </Stack>
              </Stack>
            ))}
          </Stack>
        </Paper>
      )}

      {selectedResume?.analysis && <ResumeAnalysisView analysis={selectedResume.analysis} />}

      <ResumePreviewModal resume={previewResume} onClose={() => setPreviewResume(null)} />
    </Stack>
  );
}
