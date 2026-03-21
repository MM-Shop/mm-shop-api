import { Router, type Request, type Response, type NextFunction } from 'express';
import { getPool } from '../db/pool.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validation.js';
import {
  createCategoryBodySchema,
  updateCategoryBodySchema,
} from '../schemas/categorySchema.js';
import {
  createCriteriaBodySchema,
  updateCriteriaBodySchema,
} from '../schemas/criteriaSchema.js';
import {
  createProductGroupBodySchema,
  updateProductGroupBodySchema,
  updateGroupCriteriaBodySchema,
  createProductBodySchema,
  updateProductBodySchema,
} from '../schemas/productSchema.js';
import {
  createAdminUserBodySchema,
  updateAdminUserBodySchema,
} from '../schemas/adminUserSchema.js';
import * as categoryService from '../services/categoryService.js';
import * as criteriaService from '../services/criteriaService.js';
import * as productGroupService from '../services/productGroupService.js';
import * as productService from '../services/productService.js';
import * as adminUserService from '../services/adminUserService.js';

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
