// Shared test helpers: an app wired with fake services.
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

export const testConfig = loadConfig({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173' });

export function makeApp(overrides = {}) {
  return createApp({ config: testConfig, ...overrides });
}
