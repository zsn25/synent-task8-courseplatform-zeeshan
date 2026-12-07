// LearnLoop — validated configuration. Fails fast with a readable message if something is missing.
import { z } from 'zod';

/** The schema depends on NODE_ENV: production requires every key; development/test use local fakes. */
function makeSchema(nodeEnv) {
  const isTest = nodeEnv === 'test';
  const isProd = nodeEnv === 'production';
  const external = (schema) => (isProd ? schema : schema.optional());

  return z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().default(5000),
    MONGO_URL: isTest ? z.string().optional() : z.string().min(1, 'MONGO_URL is required'),
    JWT_SECRET: isTest
      ? z.string().default('test-secret-test-secret-test-secret')
      : z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    CLIENT_URL: isProd
      ? z.string({ required_error: 'CLIENT_URL is required (the public site URL, e.g. https://your-app.vercel.app)' }).url()
      : z.string().url().default('http://localhost:5173'),
    // How many proxies sit in front of the app. Production: Vercel rewrite + Render = 2.
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
    AUTH_RATE_LIMIT: z.coerce.number().int().positive().optional(),

    // Email (Brevo SMTP)
    SMTP_HOST: external(z.string().min(1)),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: external(z.string().min(1)),
    SMTP_PASS: external(z.string().min(1)),
    MAIL_FROM: external(z.string().min(1)),

    // Razorpay (test mode)
    RAZORPAY_KEY_ID: external(z.string().min(1)),
    RAZORPAY_KEY_SECRET: external(z.string().min(1)),
    RAZORPAY_WEBHOOK_SECRET: external(z.string().min(1)),

    // Cloudinary
    CLOUDINARY_CLOUD_NAME: external(z.string().min(1)),
    CLOUDINARY_API_KEY: external(z.string().min(1)),
    CLOUDINARY_API_SECRET: external(z.string().min(1)),
  });
}

export function loadConfig(env = process.env) {
  const parsed = makeSchema(env.NODE_ENV ?? 'development').safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}\nSee server/.env.example`);
  }
  return Object.freeze({ ...parsed.data, isProd: parsed.data.NODE_ENV === 'production' });
}
