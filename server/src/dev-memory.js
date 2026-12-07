// LearnLoop — zero-setup local backend: in-memory MongoDB + seed data + the API.
//   npm run dev:memory
// Demo logins: demo@learnloop.dev / demo-admin@learnloop.dev / admin@learnloop.local — password "password123"
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { runSeed, loadLessonVideos } from './seed.js';

const mongo = await MongoMemoryServer.create();
process.env.MONGO_URL = mongo.getUri('learnloop');
process.env.NODE_ENV ??= 'development';
process.env.JWT_SECRET ??= 'dev-only-secret-dev-only-secret-dev-only';

await mongoose.connect(process.env.MONGO_URL);
await runSeed({
  env: {
    ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? 'admin@learnloop.local',
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? 'password123',
    DEMO_PASSWORD: process.env.DEMO_PASSWORD ?? 'password123',
    SAMPLE_VIDEO_URLS: process.env.SAMPLE_VIDEO_URLS ?? '',
  },
  log: (m) => console.log(`[seed] ${m}`),
  lessonVideos: loadLessonVideos(),
});
await mongoose.disconnect();

await import('./server.js');

const stop = async () => {
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
