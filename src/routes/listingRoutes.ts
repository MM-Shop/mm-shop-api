import { Router, type Request, type Response, type NextFunction } from 'express';
import { getPool } from '../db/pool.js';
import { getProductListings, getProductGroupBySlug } from '../services/productListingService.js';
import * as categoryService from '../services/categoryService.js';
import * as contactService from '../services/contactService.js';
import * as homeSettingsService from '../services/homeSettingsService.js';
import { SUPPORTED_LOCALES, DEFAULT_LOCALE, type SupportedLocale } from '../constants/locales.js';

const router = Router();

function resolveLocale(req: Request): SupportedLocale {
  const fromQuery = req.query.locale as string | undefined;
  const fromHeader = req.headers['accept-language']?.split(',')[0]?.trim().split('-')[0];
  const candidate = fromQuery ?? fromHeader;
  return (SUPPORTED_LOCALES as readonly string[]).includes(candidate ?? '')
    ? (candidate as SupportedLocale)
    : DEFAULT_LOCALE;
}

router.get('/categories', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const locale = resolveLocale(req);
    const rows = await categoryService.listCategories(pool, locale);
    res.json(categoryService.buildCategoryTree(rows));
  } catch (err) {
    next(err);
  }
});

router.get('/products', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const locale = resolveLocale(req);
    const category = req.query.category as string | undefined;
    const page = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
    const perPage = req.query.per_page ? parseInt(req.query.per_page as string, 10) : undefined;

    const result = await getProductListings(pool, { category, page, perPage, locale });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/home-products', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const locale = resolveLocale(req);
    const perPage = req.query.per_page ? parseInt(req.query.per_page as string, 10) : 200;
    const result = await getProductListings(pool, { onlyShowOnHome: true, perPage, locale });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/products/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const locale = resolveLocale(req);
    const result = await getProductGroupBySlug(pool, req.params.slug as string, locale);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/contacts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await contactService.listVisibleContacts(pool);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/home-settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await homeSettingsService.getHomeSettings(pool);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
