import { z } from 'zod';

export const criteriaRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  value_type: z.string(),
  value_config: z.unknown(),
  sort_order: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type CriteriaRow = z.infer<typeof criteriaRowSchema>;

export const createCriteriaBodySchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  valueType: z.enum(['string', 'number', 'color', 'boolean']),
  valueConfig: z.record(z.string(), z.unknown()).optional(),
  sortOrder: z.number().int().optional(),
});

export const updateCriteriaBodySchema = z.object({
  name: z.string().min(1).max(255).optional(),
  slug: z.string().min(1).max(255).optional(),
  valueType: z.enum(['string', 'number', 'color', 'boolean']).optional(),
  valueConfig: z.record(z.string(), z.unknown()).optional(),
  sortOrder: z.number().int().optional(),
});

export const criteriaTranslationRowSchema = z.object({
  id: z.string(),
  criteria_definition_id: z.string(),
  locale: z.string(),
  name: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type CriteriaTranslationRow = z.infer<typeof criteriaTranslationRowSchema>;

export const upsertCriteriaTranslationBodySchema = z.object({
  name: z.string().min(1, 'Required').max(255, 'Max 255 characters'),
});
