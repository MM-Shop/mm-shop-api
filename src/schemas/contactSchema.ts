import { z } from 'zod';
import { CONTACT_KINDS } from '../constants/contacts.js';

export const contactRowSchema = z.object({
  id: z.string(),
  kind: z.string(),
  value: z.string(),
  is_visible: z.boolean(),
  sort_order: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type ContactRow = z.infer<typeof contactRowSchema>;

export const contactKindSchema = z.enum(CONTACT_KINDS);

// Both fields optional so the admin panel can flip visibility without
// re-sending the value, and vice versa.
export const updateContactBodySchema = z.object({
  value: z.string().max(255).optional(),
  isVisible: z.boolean().optional(),
});
