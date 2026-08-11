import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email().max(320),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  displayName: z.string().trim().min(1).max(80).optional(),
});

export const loginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20),
});

export const completeOnboardingSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  intent: z.enum(['artist', 'label', 'fan', 'researcher']),
  focus: z.enum(['himra', 'ivorian_rap', 'general']),
});

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type RefreshDto = z.infer<typeof refreshSchema>;
export type CompleteOnboardingDto = z.infer<typeof completeOnboardingSchema>;
