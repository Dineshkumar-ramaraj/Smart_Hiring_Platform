import { createRequire } from 'node:module';
import { AppError } from './AppError.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

export function isValidPdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) {
    return false;
  }
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

export async function extractPdfText(buffer) {
  if (!isValidPdfBuffer(buffer)) {
    throw new AppError('Uploaded file is not a valid PDF document', 400);
  }

  try {
    const parsed = await pdfParse(buffer);
    const text = (parsed?.text || '').replace(/\s+\n/g, '\n').trim();

    if (text.length < 20) {
      throw new AppError(
        'Could not extract readable text from this PDF. Please upload a text-based PDF resume.',
        400
      );
    }

    return text;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Failed to parse PDF document', 400);
  }
}
