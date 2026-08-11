import { z } from 'zod';

export const askChatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message is required')
    .max(500, 'Message must be at most 500 characters'),
});

export type AskChatDto = z.infer<typeof askChatSchema>;
