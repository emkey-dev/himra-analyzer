import { z } from 'zod';

export const createLexiconSchema = z.object({
  term: z.string().trim().min(1).max(80),
  aliases: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  glossFr: z.string().trim().max(240).optional().nullable(),
  glossEn: z.string().trim().max(240).optional().nullable(),
  category: z.string().trim().max(80).optional().nullable(),
  kind: z.enum(['DETECTED', 'POTENTIAL', 'UNKNOWN']).default('DETECTED'),
  notes: z.string().trim().max(500).optional().nullable(),
  active: z.boolean().default(true),
});

export const updateLexiconSchema = createLexiconSchema.partial();

export type CreateLexiconDto = z.infer<typeof createLexiconSchema>;
export type UpdateLexiconDto = z.infer<typeof updateLexiconSchema>;
