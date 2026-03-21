import { z } from 'zod';

export const adminUserRowSchema = z.object({
  id: z.string(),
  username: z.string(),
  password_hash: z.string(),
  display_name: z.string(),
  is_active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type AdminUserRow = z.infer<typeof adminUserRowSchema>;

export const loginBodySchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const createAdminUserBodySchema = z.object({
  username: z.string().min(3).max(100),
  password: z.string().min(8).max(128),
  displayName: z.string().min(1).max(255),
});

export const updateAdminUserBodySchema = z.object({
  username: z.string().min(3).max(100).optional(),
  password: z.string().min(8).max(128).optional(),
  displayName: z.string().min(1).max(255).optional(),
  isActive: z.boolean().optional(),
});
