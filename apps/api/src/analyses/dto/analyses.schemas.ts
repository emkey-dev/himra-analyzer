import { z } from 'zod';

export const createAnalysisSchema = z.object({
  trackId: z.string().uuid(),
});

export type CreateAnalysisDto = z.infer<typeof createAnalysisSchema>;
