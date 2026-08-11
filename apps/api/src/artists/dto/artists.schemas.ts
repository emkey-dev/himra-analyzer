import { z } from 'zod';

export const createArtistSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  country: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(2000).optional(),
});

export type CreateArtistDto = z.infer<typeof createArtistSchema>;
