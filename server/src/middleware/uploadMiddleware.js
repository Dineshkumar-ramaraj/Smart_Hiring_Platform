import multer from 'multer';
import { AppError } from '../utils/AppError.js';
import { isValidPdfBuffer } from '../utils/pdfExtractor.js';

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const isPdfMime = file.mimetype === 'application/pdf';
    const isPdfExt = file.originalname?.toLowerCase().endsWith('.pdf');
    if (!isPdfMime || !isPdfExt) {
      return cb(new AppError('Only PDF files (.pdf) are allowed', 400));
    }
    return cb(null, true);
  },
});

export function uploadSingleResumePdf(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError('Resume file must not exceed 5 MB', 400));
        }
        return next(new AppError(`File upload error: ${err.message}`, 400));
      }
      return next(err);
    }

    if (!req.file) {
      return next(new AppError('Please attach a PDF resume file under the "file" field', 400));
    }

    if (!isValidPdfBuffer(req.file.buffer)) {
      return next(new AppError('Invalid PDF content signature', 400));
    }

    return next();
  });
}
