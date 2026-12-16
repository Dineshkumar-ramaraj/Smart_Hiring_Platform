import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

class LocalStorageProvider {
  constructor(baseDir) {
    this.baseDir = path.resolve(baseDir);
  }

  resolveSafePath(storageKey) {
    const cleanKey = path.basename(storageKey);
    const fullPath = path.resolve(this.baseDir, cleanKey);
    if (!fullPath.startsWith(this.baseDir + path.sep) && fullPath !== this.baseDir) {
      throw new AppError('Invalid storage key', 400);
    }
    return fullPath;
  }

  async save({ buffer, extension = '.pdf' }) {
    await fs.mkdir(this.baseDir, { recursive: true });
    const storageKey = `${crypto.randomUUID()}${extension}`;
    const fullPath = this.resolveSafePath(storageKey);
    await fs.writeFile(fullPath, buffer, { mode: 0o600 });
    return storageKey;
  }

  async read(storageKey) {
    const fullPath = this.resolveSafePath(storageKey);
    return fs.readFile(fullPath);
  }

  async remove(storageKey) {
    if (!storageKey) return;
    const fullPath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(fullPath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }
}

function createStorageProvider() {
  if (env.FILE_STORAGE_PROVIDER === 'local') {
    return new LocalStorageProvider(path.join(env.LOCAL_STORAGE_DIR, 'resumes'));
  }
  throw new AppError(
    `Storage provider "${env.FILE_STORAGE_PROVIDER}" requires cloud credentials configuration`,
    500
  );
}

export const storageService = createStorageProvider();
