import multer from 'multer';
import { ALLOWED_MIME, MAX_BYTES } from '../services/storageService.js';

// Memory storage — small files, immediately written to disk via the service layer.
// Keeps the upload pipeline storage-agnostic (so we can pivot to R2/S3 later).
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.includes(file.mimetype)) return cb(null, true);
    cb(new Error(`Unsupported file type: ${file.mimetype}`));
  },
});
