import { z } from 'zod';

export const textReplacementSchema = z.object({
  from: z.string().trim().min(1).max(200),
  to: z.string().trim().min(1).max(200),
  glossFr: z.string().trim().max(500).optional().nullable(),
});

export const submitCorrectionSchema = z.object({
  proposedFullText: z.string().trim().min(1).max(200_000),
  replacements: z.array(textReplacementSchema).max(100).optional(),
});

export type SubmitCorrectionDto = z.infer<typeof submitCorrectionSchema>;

export const reviewCorrectionSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  reviewNote: z.string().trim().max(5_000).optional().nullable(),
});

export type ReviewCorrectionDto = z.infer<typeof reviewCorrectionSchema>;
