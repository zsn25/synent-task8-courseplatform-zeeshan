// LearnLoop — Express app factory. External services are injected so tests can fake them.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { errorHandler, notFound } from './middleware/error.js';
import { authRouter } from './routes/auth.js';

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

  app.set('trust proxy', 1); // Render / Vercel sit in front of us
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config?.CLIENT_URL, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  const api = express.Router();
  api.get('/health', (req, res) => res.json({ ok: true }));
  api.use('/auth', authRouter({ isTest: config?.NODE_ENV === 'test' }));
  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
