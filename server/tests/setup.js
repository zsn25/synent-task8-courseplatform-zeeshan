// Test database lifecycle: in-memory MongoDB, or MONGO_URL_TEST if the binary can't be downloaded.
import { beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';

let memoryServer;

beforeAll(async () => {
  let url = process.env.MONGO_URL_TEST;
  if (!url) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    url = memoryServer.getUri();
  }
  await mongoose.connect(url, { dbName: 'learnloop_test' });
});

afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await memoryServer?.stop();
});
