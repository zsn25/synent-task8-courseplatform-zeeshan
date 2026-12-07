// LearnLoop — production entry point.
import mongoose from 'mongoose';
import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { createMailer } from './services/mailer.js';
import { createPayments } from './services/payments.js';
import { createMedia } from './services/media.js';

const config = loadConfig();

await mongoose.connect(config.MONGO_URL);
console.log('MongoDB connected');

const app = createApp({
  config,
  mailer: createMailer(config),
  payments: createPayments(config),
  media: createMedia(config),
});

app.listen(config.PORT, () => console.log(`LearnLoop API listening on :${config.PORT}`));
