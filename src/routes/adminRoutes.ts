import { Router, type Request, type Response, type NextFunction } from 'express';
import { getPool } from '../db/pool.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validation.js';
import {
  createCategoryBodySchema,
  updateCategoryBodySchema,
  upsertCategoryTranslationBodySchema,
} from '../schemas/categorySchema.js';
import {
  createCriteriaBodySchema,
  updateCriteriaBodySchema,
  upsertCriteriaTranslationBodySchema,
} from '../schemas/criteriaSchema.js';
import {
  createProductGroupBodySchema,
  updateProductGroupBodySchema,
  updateGroupCriteriaBodySchema,
  createProductBodySchema,
  updateProductBodySchema,
  upsertProductGroupTranslationBodySchema,
} from '../schemas/productSchema.js';
import {
  createAdminUserBodySchema,
  updateAdminUserBodySchema,
} from '../schemas/adminUserSchema.js';
import { contactKindSchema, updateContactBodySchema } from '../schemas/contactSchema.js';
import * as categoryService from '../services/categoryService.js';
import * as criteriaService from '../services/criteriaService.js';
import * as productGroupService from '../services/productGroupService.js';
import * as productService from '../services/productService.js';
import * as productImageService from '../services/productImageService.js';
import * as adminUserService from '../services/adminUserService.js';
import * as contactService from '../services/contactService.js';
import * as homeSettingsService from '../services/homeSettingsService.js';
import { saveBuffer } from '../services/storageService.js';
import { upload } from '../middleware/upload.js';
import { SUPPORTED_LOCALES } from '../constants/locales.js';
import { z } from 'zod';

const router = Router();

router.use(requireAdmin);

// --- Categories ---

router.post('/categories', validate(createCategoryBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await categoryService.createCategory(pool, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const rows = await categoryService.listCategories(pool);
    const tree = categoryService.buildCategoryTree(rows);
    res.json(tree);
  } catch (err) {
    next(err);
  }
});

router.put('/categories/:id', validate(updateCategoryBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await categoryService.updateCategory(pool, req.params.id as string, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await categoryService.deleteCategory(pool, req.params.id as string);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.post(
  '/categories/:id/image',
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pool = await getPool();
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No file uploaded' });
        return;
      }
      const saved = await saveBuffer(file.buffer, file.mimetype, file.originalname);
      const row = await categoryService.setCategoryImage(pool, req.params.id as string, saved.url);
      res.status(201).json(row);
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/categories/:id/image', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await categoryService.clearCategoryImage(pool, req.params.id as string);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.get('/categories/:id/translations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await categoryService.listCategoryTranslations(pool, req.params.id as string);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put(
  '/categories/:id/translations/:locale',
  validate(upsertCategoryTranslationBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const locale = req.params.locale as string;
      if (!(SUPPORTED_LOCALES as readonly string[]).includes(locale)) {
        res.status(400).json({ error: `Unsupported locale: ${locale}` });
        return;
      }
      const pool = await getPool();
      const result = await categoryService.upsertCategoryTranslation(
        pool,
        req.params.id as string,
        locale,
        (req.body as { name: string }).name,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/categories/:id/translations/:locale', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await categoryService.deleteCategoryTranslation(
      pool,
      req.params.id as string,
      req.params.locale as string,
    );
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// --- Criteria Definitions ---

router.post('/criteria', validate(createCriteriaBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await criteriaService.createCriteria(pool, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/criteria', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await criteriaService.listCriteria(pool);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put('/criteria/:id', validate(updateCriteriaBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await criteriaService.updateCriteria(pool, req.params.id as string, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/criteria/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await criteriaService.deleteCriteria(pool, req.params.id as string);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.get('/criteria/:id/translations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await criteriaService.listCriteriaTranslations(pool, req.params.id as string);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put(
  '/criteria/:id/translations/:locale',
  validate(upsertCriteriaTranslationBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const locale = req.params.locale as string;
      if (!(SUPPORTED_LOCALES as readonly string[]).includes(locale)) {
        res.status(400).json({ error: `Unsupported locale: ${locale}` });
        return;
      }
      const pool = await getPool();
      const result = await criteriaService.upsertCriteriaTranslation(
        pool,
        req.params.id as string,
        locale,
        (req.body as { name: string }).name,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/criteria/:id/translations/:locale', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await criteriaService.deleteCriteriaTranslation(
      pool,
      req.params.id as string,
      req.params.locale as string,
    );
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// --- Product Groups ---

router.post('/product-groups', validate(createProductGroupBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await productGroupService.createProductGroup(pool, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/product-groups', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await productGroupService.listProductGroups(pool);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/product-groups/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await productGroupService.getProductGroup(pool, req.params.id as string);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put('/product-groups/:id', validate(updateProductGroupBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await productGroupService.updateProductGroup(pool, req.params.id as string, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/product-groups/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await productGroupService.deleteProductGroup(pool, req.params.id as string);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.put('/product-groups/:id/criteria', validate(updateGroupCriteriaBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await productGroupService.updateGroupCriteria(pool, req.params.id as string, req.body.criteria);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/product-groups/:id/translations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await productGroupService.listProductGroupTranslations(pool, req.params.id as string);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put(
  '/product-groups/:id/translations/:locale',
  validate(upsertProductGroupTranslationBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const locale = req.params.locale as string;
      if (!(SUPPORTED_LOCALES as readonly string[]).includes(locale)) {
        res.status(400).json({ error: `Unsupported locale: ${locale}` });
        return;
      }
      const pool = await getPool();
      const body = req.body as { name: string; description?: string | null };
      const result = await productGroupService.upsertProductGroupTranslation(
        pool,
        req.params.id as string,
        locale,
        body.name,
        body.description,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/product-groups/:id/translations/:locale', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await productGroupService.deleteProductGroupTranslation(
      pool,
      req.params.id as string,
      req.params.locale as string,
    );
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// --- Products (variants) ---

router.post('/products', validate(createProductBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await productService.createProduct(pool, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/products', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const groupId = req.query.groupId as string;
    if (!groupId) {
      res.status(400).json({ error: 'groupId query parameter is required' });
      return;
    }
    const result = await productService.listProducts(pool, groupId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put('/products/:id', validate(updateProductBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await productService.updateProduct(pool, req.params.id as string, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/products/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await productService.deleteProduct(pool, req.params.id as string);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// --- Product Images ---

router.get('/products/:id/images', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const images = await productImageService.listImages(pool, req.params.id as string);
    res.json(images);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/products/:id/images',
  upload.array('files', 10),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pool = await getPool();
      const productId = req.params.id as string;
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length === 0) {
        res.status(400).json({ error: 'No files uploaded' });
        return;
      }
      const existing = await productImageService.countImages(pool, productId);
      const remaining = productImageService.MAX_IMAGES_PER_PRODUCT - existing;
      if (files.length > remaining) {
        res.status(400).json({
          error: `Too many images — ${remaining} slot${remaining === 1 ? '' : 's'} left (max ${productImageService.MAX_IMAGES_PER_PRODUCT}).`,
        });
        return;
      }
      const saved: { url: string; alt?: string | null }[] = [];
      for (const f of files) {
        const result = await saveBuffer(f.buffer, f.mimetype, f.originalname);
        saved.push({ url: result.url });
      }
      const inserted = await productImageService.appendImages(pool, productId, saved);
      res.status(201).json(inserted);
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/products/images/:imageId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await productImageService.deleteImage(pool, req.params.imageId as string);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

const reorderImagesBody = z.object({ ids: z.array(z.string().uuid()).min(1) });

router.put(
  '/products/:id/images/order',
  validate(reorderImagesBody),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pool = await getPool();
      const result = await productImageService.reorderImages(
        pool,
        req.params.id as string,
        (req.body as { ids: string[] }).ids,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

// --- Contacts ---
//
// The four rows are seeded by migration — there is no create or delete here,
// only editing the value and toggling storefront visibility.

router.get('/contacts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await contactService.listContacts(pool);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put(
  '/contacts/:kind',
  validate(updateContactBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const kind = contactKindSchema.safeParse(req.params.kind);
      if (!kind.success) {
        res.status(400).json({ error: `Unknown contact kind: ${req.params.kind}` });
        return;
      }
      const pool = await getPool();
      const result = await contactService.updateContact(pool, kind.data, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

// --- Home page settings ---
//
// One hero image for every screen size. Uploading replaces the previous file.

router.get('/home-settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await homeSettingsService.getHomeSettings(pool);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/home-settings/hero-image',
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pool = await getPool();
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No file uploaded' });
        return;
      }
      const saved = await saveBuffer(file.buffer, file.mimetype, file.originalname);
      const result = await homeSettingsService.setHeroImage(pool, saved.url);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/home-settings/hero-image', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await homeSettingsService.clearHeroImage(pool);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// --- Admin Users ---

router.post('/users', validate(createAdminUserBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await adminUserService.createAdminUser(pool, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await adminUserService.listAdminUsers(pool);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await adminUserService.getAdminUser(pool, req.params.id as string);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.put('/users/:id', validate(updateAdminUserBodySchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    const result = await adminUserService.updateAdminUser(pool, req.params.id as string, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pool = await getPool();
    await adminUserService.deleteAdminUser(pool, req.params.id as string);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
