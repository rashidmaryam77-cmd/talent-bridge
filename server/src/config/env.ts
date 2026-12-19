import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: envPath });

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CV_UPLOAD_DIR: z.string().trim().min(1).optional(),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  AUTH_LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(900_000),
  AUTH_LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AUTH_FORGOT_PASSWORD_RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(900_000),
  AUTH_FORGOT_PASSWORD_RATE_LIMIT_MAX: z.coerce
    .number()
    .int()
    .positive()
    .default(5),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters long'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  AUTH_COOKIE_NAME: z.string().default('tb_auth_token'),
  CSRF_COOKIE_NAME: z.string().default('tb_csrf_token'),
  GOOGLE_CLIENT_ID: z.string().trim().optional().transform((value) => (value ? value : undefined)),
  GEMINI_API_KEY: z.string().trim().optional().transform((value) =>
    value && value !== 'YOUR_NEW_API_KEY' ? value : undefined
  ),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.1-flash-lite'),
  GEMINI_ALLOW_CV_TEXT: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  GEMINI_ALLOW_MATCH_EXPLANATIONS: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  SMTP_HOST: z.string().trim().optional().transform((value) => (value ? value : undefined)),
  SMTP_PORT: z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : value),
    z.coerce.number().int().min(1).max(65535).default(587)
  ),
  SMTP_SECURE: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  SMTP_USER: z.string().trim().optional().transform((value) => (value ? value : undefined)),
  SMTP_PASS: z.string().trim().optional().transform((value) => (value ? value : undefined)),
  SMTP_FROM: z.string().trim().optional().transform((value) => (value ? value : undefined)),
  FRONTEND_BASE_URL: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value.replace(/\/+$/, '') : undefined)),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    'Invalid environment configuration:',
    parsed.error.flatten().fieldErrors
  );
  process.exit(1);
}

export const env = {
  ...parsed.data,
  CORS_ORIGINS: parsed.data.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
