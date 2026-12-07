// LearnLoop — Razorpay (test mode): create orders and verify checkout + webhook signatures.
import crypto from 'node:crypto';
import Razorpay from 'razorpay';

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

export function createPayments(config) {
  const client = new Razorpay({ key_id: config.RAZORPAY_KEY_ID, key_secret: config.RAZORPAY_KEY_SECRET });
  return {
    keyId: config.RAZORPAY_KEY_ID,
    async createOrder({ amount, receipt, notes }) {
      const order = await client.orders.create({ amount, currency: 'INR', receipt, notes });
      return { id: order.id, amount: order.amount, currency: order.currency };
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
