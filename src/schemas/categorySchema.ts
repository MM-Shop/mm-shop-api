import { z } from 'zod';

export const categoryRowSchema = z.object({
  id: z.string(),
  parent_id: z.string().nullable(),
  name: z.string(),
  slug: z.string(),
  sort_order: z.number(),
  image_url: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type CategoryRow = z.infer<typeof categoryRowSchema>;

export const createCategoryBodySchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  parentId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().optional(),
});

export const updateCategoryBodySchema = z.object({
  name: z.string().min(1).max(255).optional(),
  slug: z.string().min(1).max(255).optional(),
  parentId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().optional(),
});

export const categoryTranslationRowSchema = z.object({
  id: z.string(),
  category_id: z.string(),
  locale: z.string(),
  name: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type CategoryTranslationRow = z.infer<typeof categoryTranslationRowSchema>;

export const upsertCategoryTranslationBodySchema = z.object({
  name: z.string().min(1, 'Required').max(255, 'Max 255 characters'),
});
