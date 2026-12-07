// LearnLoop — email sending via Brevo SMTP (Nodemailer). Tests use fakeMailer().
import nodemailer from 'nodemailer';
import { templates } from '../emails/templates.js';

/**
 * Every mailer exposes: send({ type, to, name, link, ...extra }) → Promise<void>
 * `type` is one of the keys in emails/templates.js.
 */
export function createMailer(config) {
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
  });

  return {
    async send({ type, to, ...data }) {
      const { subject, html } = templates[type](data);
      try {
        await transport.sendMail({ from: config.MAIL_FROM, to, subject, html });
      } catch (err) {
        // Email failure must not break the user's action (e.g. a paid enrollment). Log it.
        console.error(`[mailer] failed to send "${type}" to ${to}:`, err.message);
      }
    },
  };
}

/** Development mailer: prints the email's link to the console instead of sending it. */
export function consoleMailer() {
  return {
    async send(message) {
      const { subject } = templates[message.type](message);
      console.log(`[dev-mail] to=${message.to} | ${subject} | ${message.link ?? ''}`);
    },
  };
}

/** In-memory mailer for tests. */
export function fakeMailer() {
  const sent = [];
  return {
    sent,
    async send(message) {
      templates[message.type](message); // make sure the template renders
      sent.push(message);
    },
  };
}
