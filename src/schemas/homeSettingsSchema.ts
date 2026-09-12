import { z } from 'zod';

export const homeSettingsRowSchema = z.object({
  id: z.boolean(),
  hero_image_url: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type HomeSettingsRow = z.infer<typeof homeSettingsRowSchema>;
