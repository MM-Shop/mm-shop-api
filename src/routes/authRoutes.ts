import { Router, type Request, type Response, type NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getPool } from '../db/pool.js';
import { validate } from '../middleware/validation.js';
import { loginBodySchema } from '../schemas/adminUserSchema.js';
import { verifyCredentials } from '../services/adminUserService.js';

const router = Router();

router.post('/login', validate(loginBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { username, password } = req.body as { username: string; password: string };

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw Object.assign(new Error('JWT_SECRET environment variable is not configured'), { statusCode: 500 });
    }

    const pool = await getPool();
    const user = await verifyCredentials(pool, username, password);

    if (!user) {
      throw Object.assign(new Error('Invalid credentials'), { statusCode: 401 });
    }

    const token = jwt.sign(
      { sub: user.id, role: 'admin', username: user.username },
      jwtSecret,
      { expiresIn: '8h' },
    );

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

export default router;
