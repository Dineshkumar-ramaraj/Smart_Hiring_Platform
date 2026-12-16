import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { interviewApi } from '../api/interviewApi.js';
import { resumeApi } from '../api/resumeApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import InterviewConfigForm from '../components/interview/InterviewConfigForm.jsx';

export default function CreateInterviewPage() {
  const navigate = useNavigate();
  const [resumes, setResumes] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    resumeApi
      .list(1, 20)
      .then((res) => setResumes(res.data?.items || []))
      .catch(() => setResumes([]));
  }, []);

  async function handleCreate(payload) {
    setSubmitting(true);
    try {
      const createRes = await interviewApi.create(payload);
      const interview = createRes.data?.interview;
      await interviewApi.start(interview.id);
      toast.success('Interview started!');
      navigate(`/interviews/${interview.id}`);
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to configure interview'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Configure AI Mock Interview</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tailor your interview type, difficulty, technologies, and optional resume context.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <InterviewConfigForm resumes={resumes} onSubmit={handleCreate} submitting={submitting} />
      </section>
    </div>
  );
}
