import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const documentIdParamsSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid document ID format'),
});

export type DocumentIdParams = z.infer<typeof documentIdParamsSchema>;

