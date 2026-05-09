import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import listingRoutes from './routes/listingRoutes.js';
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { uploadsDirectory } from './services/storageService.js';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/uploads', express.static(uploadsDirectory(), { maxAge: '7d' }));

app.use('/api', listingRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);

// Multer surfaces oversized/wrong-type uploads as MulterError; convert to 400 JSON.
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: err.message });
    return;
  }
  next(err);
});

app.use(errorHandler);

export default app;
