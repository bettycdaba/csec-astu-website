import { z } from 'zod';
import { PASSWORD_MAX_LENGTH } from '../utils/crypto.js';

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(254, 'Email address is too long.'),
  password: z
    .string()
    .min(1, 'Password is required.')
    .max(PASSWORD_MAX_LENGTH, 'Invalid email or password.'),
});

export type LoginInput = z.infer<typeof loginSchema>;
