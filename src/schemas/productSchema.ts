import { z } from 'zod';

// Product group schemas
export const productGroupRowSchema = z.object({
  id: z.string(),
  category_id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type ProductGroupRow = z.infer<typeof productGroupRowSchema>;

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
  price: z.number(),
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
  price: z.number(),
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
  group_slug: z.string(),
  category_id: z.string(),
  category_name: z.string(),
  category_slug: z.string(),
  variant_count: z.number(),
  price_min: z.number().nullable(),
  price_max: z.number().nullable(),
  available_criteria: z.unknown(),
});

export const listingCountSchema = z.object({
  total: z.number(),
});

// Request body schemas
export const createProductGroupBodySchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  criteriaIds: z.array(z.string().uuid()).optional(),
});

export const updateProductGroupBodySchema = z.object({
  categoryId: z.string().uuid().optional(),
  name: z.string().min(1).max(255).optional(),
  slug: z.string().min(1).max(255).optional(),
  description: z.string().nullable().optional(),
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
  price: z.number().positive(),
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
  price: z.number().positive().optional(),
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

export const productVariantSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  price: z.number(),
  stock_qty: z.number(),
  is_active: z.boolean(),
  criteria: z.unknown(),
});
