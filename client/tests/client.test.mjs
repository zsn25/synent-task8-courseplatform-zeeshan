// Client regression tests (node --test, no dependencies).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('vercel.json proxies /api to Render and falls back to index.html for SPA routes', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const [api, spa] = config.rewrites;
  assert.equal(api.source, '/api/:path*');
  assert.match(api.destination, /^https:\/\/[a-z0-9-]+\.onrender\.com\/api\/:path\*$/);
  assert.deepEqual(spa, { source: '/(.*)', destination: '/index.html' });
});

/** Fake Razorpay Checkout that we can drive like a user. */
function installFakeRazorpay() {
  const instances = [];
  globalThis.window = {
    Razorpay: class {
      constructor(options) {
        this.options = options;
        this.listeners = {};
        instances.push(this);
      }
      on(event, fn) {
        this.listeners[event] = fn;
      }
      open() {}
    },
  };
  globalThis.document = { createElement: () => ({}), body: { appendChild() {} } };
  return instances;
}

test('a failed card attempt does not end checkout — a retry that succeeds still resolves', async () => {
  const instances = installFakeRazorpay();
  const { openCheckout } = await import(`../src/lib/razorpay.js?t=${Date.now()}`);
  const attempts = [];
  const pending = openCheckout({ keyId: 'k', orderId: 'order_1', amount: 100, currency: 'INR', title: 'T', onFailedAttempt: (r) => attempts.push(r) });
  await new Promise((r) => setTimeout(r, 0));
  const rzp = instances[0];

  rzp.listeners['payment.failed']({ error: { description: 'Card declined' } });
  rzp.options.handler({ razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_2', razorpay_signature: 'sig' });

  assert.deepEqual(await pending, { orderId: 'order_1', paymentId: 'pay_2', signature: 'sig' });
  assert.deepEqual(attempts, ['Card declined']);
});

test('closing the checkout rejects with dismissed and the last failure reason', async () => {
  const instances = installFakeRazorpay();
  const { openCheckout } = await import(`../src/lib/razorpay.js?t=${Date.now() + 1}`);
  const pending = openCheckout({ keyId: 'k', orderId: 'order_2', amount: 100, currency: 'INR', title: 'T' });
  await new Promise((r) => setTimeout(r, 0));
  const rzp = instances[0];
  rzp.listeners['payment.failed']({ error: { description: 'Insufficient funds' } });
  rzp.options.modal.ondismiss();
  await assert.rejects(pending, (err) => err.dismissed === true && err.lastFailure === 'Insufficient funds');
});
