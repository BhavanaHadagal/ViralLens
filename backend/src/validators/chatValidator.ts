import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const askChatSchema = z.object({
  question: z
    .string({ required_error: 'Question is required' })
    .trim()
    .min(1, 'Question cannot be empty')
    .max(4000, 'Question must be at most 4000 characters'),
  chatId: z.string().regex(objectIdRegex, 'Invalid chatId format').optional(),
  documentIds: z
    .array(z.string().regex(objectIdRegex, 'Invalid documentId format'))
    .max(50, 'Too many selected documents')
    .optional(),
});

export const chatIdParamsSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid chat ID format'),
});

export type AskChatInput = z.infer<typeof askChatSchema>;

