// LearnLoop — Razorpay (test mode): create orders and verify checkout + webhook signatures.
import crypto from 'node:crypto';
import { AppError } from '../middleware/error.js';

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

/** Constant-time comparison of two hex strings. */
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function signers({ keySecret, webhookSecret }) {
  return {
    /** Razorpay Checkout signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret) */
    verifySignature({ orderId, paymentId, signature }) {
      return safeEqual(hmac(keySecret, `${orderId}|${paymentId}`), signature);
    },
    /** Webhook signature = HMAC_SHA256(raw request body, webhook_secret) */
    verifyWebhook(rawBody, signature) {
      return safeEqual(hmac(webhookSecret, rawBody), signature);
    },
  };
}

const providerError = (detail) => {
  if (process.env.NODE_ENV !== 'test') console.error('[razorpay] order creation failed:', detail);
  return new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'Could not start the payment right now. Please try again in a moment');
};

/**
 * Talks to the Razorpay Orders API directly over HTTPS (no SDK), so failures surface as clear errors.
 * @param {object} config
 * @param {{ fetchImpl?: typeof fetch }} [deps]
 */
export function createPayments(config, { fetchImpl = (...a) => fetch(...a) } = {}) {
  const auth = `Basic ${Buffer.from(`${config.RAZORPAY_KEY_ID}:${config.RAZORPAY_KEY_SECRET}`).toString('base64')}`;
  return {
    keyId: config.RAZORPAY_KEY_ID,
    async createOrder({ amount, receipt, notes }) {
      let res;
      try {
        res = await fetchImpl('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: { Authorization: auth, 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount, currency: 'INR', receipt, notes }),
          signal: AbortSignal.timeout(20_000),
        });
      } catch (err) {
        throw providerError(`${err.name}: ${err.message}${err.cause ? ` (${err.cause.code ?? err.cause.message})` : ''}`);
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw providerError(`HTTP ${res.status}: ${body?.error?.description ?? 'unknown error'}`);
      return { id: body.id, amount: body.amount, currency: body.currency };
    },
    ...signers({ keySecret: config.RAZORPAY_KEY_SECRET, webhookSecret: config.RAZORPAY_WEBHOOK_SECRET }),
  };
}

/** Same signature maths as the real thing, with fixed test secrets. */
export function fakePayments() {
  const keySecret = 'test_key_secret';
  const webhookSecret = 'test_webhook_secret';
  let n = 0;
  return {
    keyId: 'rzp_test_fake',
    async createOrder({ amount }) {
      return { id: `order_test_${++n}_${Date.now()}`, amount, currency: 'INR' };
    },
    ...signers({ keySecret, webhookSecret }),
    signCheckout: (orderId, paymentId) => hmac(keySecret, `${orderId}|${paymentId}`),
    signWebhook: (raw) => hmac(webhookSecret, raw),
  };
}
