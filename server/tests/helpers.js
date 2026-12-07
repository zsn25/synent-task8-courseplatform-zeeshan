// Shared test helpers: an app wired with fake services.
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

export const testConfig = loadConfig({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173' });

export function makeApp(overrides = {}) {
  return createApp({ config: testConfig, ...overrides });
}

let userCounter = 0;

/** Creates a verified user and returns a logged-in supertest agent plus the user document. */
export async function loginAs(app, { role = 'user', isDemo = false, isVerified = true, name = 'Test User' } = {}) {
  const request = (await import('supertest')).default;
  const bcrypt = (await import('bcryptjs')).default;
  const { User } = await import('../src/models/User.js');

  const email = `user${++userCounter}@example.com`;
  const user = await User.create({ name, email, role, isDemo, isVerified: true, passwordHash: await bcrypt.hash('secret123', 4) });
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: 'secret123' });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  if (!isVerified) await User.updateOne({ _id: user._id }, { isVerified: false });
  return { agent, user };
}

/** Minimal valid course document for direct DB inserts. */
export function courseData(overrides = {}) {
  return {
    title: 'Intro to JavaScript',
    slug: `intro-${Math.random().toString(36).slice(2, 8)}`,
    description: 'Learn the basics of JavaScript step by step.',
    category: 'Web Development',
    level: 'beginner',
    price: 49900,
    isPublished: true,
    modules: [
      {
        title: 'Getting started',
        order: 0,
        lessons: [
          { title: 'Welcome', order: 0, videoUrl: 'https://res.cloudinary.com/demo/video/upload/a.mp4', durationSec: 120 },
          { title: 'Setup', order: 1, videoUrl: 'https://res.cloudinary.com/demo/video/upload/b.mp4', durationSec: 300 },
        ],
      },
    ],
    ...overrides,
  };
}
