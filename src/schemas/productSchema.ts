import { z } from 'zod';

// Product group schemas
export const productGroupRowSchema = z.object({
  id: z.string(),
  category_id: z.string(),
  name: z.string(),
  slug: z.string(),
  // Admin-supplied identifier shown as "ID" in the back-office. Distinct from the UUID id.
  code: z.string(),
  description: z.string().nullable(),
  show_on_home: z.boolean(),
  is_active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type ProductGroupRow = z.infer<typeof productGroupRowSchema>;

// Listing variant of the group row, augmented with the first variant's first image
// so admin tables don't have to fan out one query per row.
export const productGroupListRowSchema = productGroupRowSchema.extend({
  cover_image_url: z.string().nullable(),
});

export const productGroupCriteriaRowSchema = z.object({
  id: z.string(),
  product_group_id: z.string(),
  criteria_definition_id: z.string(),
  sort_order: z.number(),
});

// Product (variant) schemas
export const productRowSchema = z.object({
  id: z.string(),
  product_group_id: z.string(),
  sku: z.string(),
  name: z.string(),
  stock_qty: z.number(),
  is_active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type ProductRow = z.infer<typeof productRowSchema>;

export const productCriteriaValueRowSchema = z.object({
  id: z.string(),
  product_id: z.string(),
  criteria_definition_id: z.string(),
  value: z.unknown(),
});

// Full product view schema
export const productFullRowSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  stock_qty: z.number(),
  is_active: z.boolean(),
  product_group_id: z.string(),
  group_name: z.string(),
  group_slug: z.string(),
  group_description: z.string().nullable(),
  category_id: z.string(),
  category_name: z.string(),
  category_slug: z.string(),
  criteria: z.unknown(),
});

// Listing schemas
export const listingEntrySchema = z.object({
  group_id: z.string(),
  group_name: z.string(),
  group_name_original: z.string(),
  group_slug: z.string(),
  category_id: z.string(),
  category_name: z.string(),
  category_slug: z.string(),
  variant_count: z.number(),
  available_criteria: z.unknown(),
  primary_image_url: z.string().nullable(),
});

export const listingCountSchema = z.object({
  total: z.number(),
});

// Request body schemas
// Admin-supplied "ID" code: SKU-shaped (uppercase letters, digits, dashes), 3–60 chars.
const productGroupCodeSchema = z
  .string()
  .min(3)
  .max(60)
  .regex(/^[A-Z0-9][A-Z0-9-]{2,59}$/);

export const createProductGroupBodySchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  code: productGroupCodeSchema,
  description: z.string().nullable().optional(),
  showOnHome: z.boolean().optional(),
  isActive: z.boolean().optional(),
  criteriaIds: z.array(z.string().uuid()).optional(),
});

export const updateProductGroupBodySchema = z.object({
  categoryId: z.string().uuid().optional(),
  name: z.string().min(1).max(255).optional(),
  slug: z.string().min(1).max(255).optional(),
  code: productGroupCodeSchema.optional(),
  description: z.string().nullable().optional(),
  showOnHome: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const updateGroupCriteriaBodySchema = z.object({
  criteria: z.array(
    z.object({
      criteriaDefinitionId: z.string().uuid(),
      sortOrder: z.number().int().optional(),
    })
  ),
});

const criteriaValueSchema = z.record(z.string(), z.unknown());

export const createProductBodySchema = z.object({
  productGroupId: z.string().uuid(),
  sku: z.string().min(1).max(100),
  name: z.string().min(1).max(255),
  stockQty: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  criteriaValues: z
    .array(
      z.object({
        criteriaDefinitionId: z.string().uuid(),
        value: criteriaValueSchema,
      })
    )
    .optional(),
});

export const updateProductBodySchema = z.object({
  sku: z.string().min(1).max(100).optional(),
  name: z.string().min(1).max(255).optional(),
  stockQty: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  criteriaValues: z
    .array(
      z.object({
        criteriaDefinitionId: z.string().uuid(),
        value: criteriaValueSchema,
      })
    )
    .optional(),
});

export const productGroupTranslationRowSchema = z.object({
  id: z.string(),
  product_group_id: z.string(),
  locale: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type ProductGroupTranslationRow = z.infer<typeof productGroupTranslationRowSchema>;

export const upsertProductGroupTranslationBodySchema = z.object({
  name: z.string().min(1, 'Required').max(255, 'Max 255 characters'),
  description: z.string().max(2000).nullable().optional(),
});

// Detail view schemas
export const productGroupDetailCriteriaSchema = z.object({
  id: z.string(),
  criteria_definition_id: z.string(),
  name: z.string(),
  slug: z.string(),
  value_type: z.string(),
  value_config: z.unknown(),
  sort_order: z.number(),
});

// Per-variant image summary embedded in variant listings so tables can render
// thumbnails without fanning out one fetch per row. Ordered by sort_order asc.
export const variantImageSummarySchema = z.object({
  id: z.string(),
  url: z.string(),
  sort_order: z.number(),
});

export const productVariantSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  stock_qty: z.number(),
  is_active: z.boolean(),
  criteria: z.unknown(),
  images: z.array(variantImageSummarySchema),
});
