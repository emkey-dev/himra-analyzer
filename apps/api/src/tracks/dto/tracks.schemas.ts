import { z } from 'zod';

const emptyToUndefined = (value: unknown): unknown =>
  value === '' || value === null || value === undefined ? undefined : value;

export const rightsStatusSchema = z.enum([
  'USER_OWNED',
  'LICENSED',
  'AUTHORIZED',
  'DEMO',
  'UNKNOWN',
]);

export const uploadTrackMetaSchema = z.object({
  title: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).max(200).optional(),
  ),
  artistId: z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  artistName: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).max(120).optional(),
  ),
  rightsStatus: z.preprocess(
    emptyToUndefined,
    rightsStatusSchema.optional(),
  ),
});

export type UploadTrackMeta = z.infer<typeof uploadTrackMetaSchema>;
