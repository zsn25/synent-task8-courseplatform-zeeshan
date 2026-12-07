// LearnLoop — Express app factory. External services are injected so tests can fake them.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { errorHandler, notFound } from './middleware/error.js';
import { authRouter } from './routes/auth.js';
import { coursesRouter } from './routes/courses.js';
import { adminCoursesRouter, uploadsRouter } from './routes/admin/courses.js';
import { requireAuth, requireAdmin, blockDemoWrites } from './middleware/auth.js';
import { enrollRouter } from './routes/enroll.js';
import { webhooksRouter } from './routes/webhooks.js';
import { learnRouter, meRouter } from './routes/learn.js';
import { adminInsightsRouter } from './routes/admin/insights.js';

/**
 * @param {object} deps
 * @param {ReturnType<typeof import('./config.js').loadConfig>} deps.config
 * @param {object} [deps.mailer]
 * @param {object} [deps.payments]
 * @param {object} [deps.media]
 */
export function createApp({ config, mailer, payments, media } = {}) {
  const app = express();
  app.locals.config = config;
  app.locals.mailer = mailer;
  app.locals.payments = payments;
  app.locals.media = media;

  // Production: browser → Vercel rewrite → Render proxy → app, so the client IP is 2 hops back.
  app.set('trust proxy', config?.TRUST_PROXY ?? 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config?.CLIENT_URL, credentials: true }));
  app.use(cookieParser());

  // Webhooks need the raw body for signature checks, so they mount before the JSON parser.
  app.use('/api/webhooks', webhooksRouter());
  app.use(express.json({ limit: '1mb' }));

  const api = express.Router();
  api.get('/health', (req, res) => res.json({ ok: true }));
  api.use('/auth', authRouter(config));
  api.use('/courses', coursesRouter());
  api.use('/enroll', enrollRouter());
  api.use('/me', meRouter());
  api.use('/learn', learnRouter());

  const admin = express.Router();
  admin.use(requireAuth, requireAdmin, blockDemoWrites);
  admin.use('/courses', adminCoursesRouter());
  admin.use('/uploads', uploadsRouter());
  admin.use('/', adminInsightsRouter());
  api.use('/admin', admin);
  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
