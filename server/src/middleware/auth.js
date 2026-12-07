// LearnLoop — authentication / authorization middleware.
import { AppError } from './error.js';
import { SESSION_COOKIE, verifySession } from '../services/tokens.js';
import { User } from '../models/User.js';

/** Loads req.user from the session cookie or responds 401. */
export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in to continue');

    let payload;
    try {
      payload = verifySession(token, req.app.locals.config.JWT_SECRET);
    } catch {
      throw new AppError(401, 'UNAUTHENTICATED', 'Your session has expired. Please log in again');
    }

    const user = await User.findById(payload.sub);
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in to continue');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return next(new AppError(403, 'FORBIDDEN', 'Admins only'));
  next();
}

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Demo accounts can look at everything but never change anything. */
export function blockDemoWrites(req, res, next) {
  if (req.user?.isDemo && !READ_METHODS.has(req.method)) {
    return next(new AppError(403, 'DEMO_READ_ONLY', 'Demo mode — read-only'));
  }
  next();
}
