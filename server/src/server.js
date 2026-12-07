// LearnLoop — server entry point.
import mongoose from 'mongoose';
import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { createMailer, consoleMailer } from './services/mailer.js';
import { createPayments, fakePayments } from './services/payments.js';
import { createMedia, fakeMedia } from './services/media.js';

const config = loadConfig();

// In development, any service without keys falls back to a local fake so the app still runs.
const mailer = config.BREVO_API_KEY || config.SMTP_HOST ? createMailer(config) : consoleMailer();
const payments = config.RAZORPAY_KEY_ID ? createPayments(config) : fakePayments();
const media = config.CLOUDINARY_CLOUD_NAME ? createMedia(config) : fakeMedia();
if (!config.isProd) {
  const fakes = [!config.BREVO_API_KEY && !config.SMTP_HOST && 'email', !config.RAZORPAY_KEY_ID && 'payments', !config.CLOUDINARY_CLOUD_NAME && 'uploads'].filter(Boolean);
  if (fakes.length) console.log(`[dev] using local fakes for: ${fakes.join(', ')}`);
}

await mongoose.connect(config.MONGO_URL);
console.log('MongoDB connected');

const app = createApp({ config, mailer, payments, media });
app.listen(config.PORT, () => console.log(`LearnLoop API listening on :${config.PORT}`));
