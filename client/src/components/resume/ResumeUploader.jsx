import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../common/Button.jsx';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export default function ResumeUploader({ onUpload, uploading = false, label = 'Upload PDF Resume' }) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);

  function validateAndSelect(file) {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Please select a PDF file (.pdf)');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      toast.error('PDF file must be 5 MB or smaller');
      return;
    }
    setSelectedFile(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('Choose a PDF resume first');
      return;
    }
    await onUpload(selectedFile);
    setSelectedFile(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center shadow-sm"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <UploadCloud className="h-6 w-6" />
      </div>
      <h2 className="mt-3 text-base font-semibold text-slate-900">{label}</h2>
      <p className="mt-1 text-xs text-slate-500">
        PDF only, up to 5 MB. Files are stored privately and never exposed publicly.
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          aria-label="Choose PDF resume"
          onChange={(e) => validateAndSelect(e.target.files?.[0])}
          className="text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
        />

        <Button type="submit" loading={uploading} disabled={!selectedFile}>
          Upload Resume
        </Button>
      </div>

      {selectedFile && (
        <p className="mt-2 text-xs font-medium text-indigo-600">
          Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
        </p>
      )}
    </form>
  );
}
