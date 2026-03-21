import { Router, type Request, type Response, type NextFunction } from 'express';
import { getPool } from '../db/pool.js';
import { getProductListings, getProductGroupBySlug } from '../services/productListingService.js';

const router = Router();

router.get('/products', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const category = req.query.category as string | undefined;
    const page = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
    const perPage = req.query.per_page ? parseInt(req.query.per_page as string, 10) : undefined;

    const result = await getProductListings(pool, { category, page, perPage });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/products/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await getProductGroupBySlug(pool, req.params.slug as string);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
