import { describe, it, expect } from 'vitest';
import { createPayments } from '../src/services/payments.js';

const config = { RAZORPAY_KEY_ID: 'rzp_test_abc', RAZORPAY_KEY_SECRET: 'sec', RAZORPAY_WEBHOOK_SECRET: 'wh' };

describe('Razorpay order client', () => {
  it('creates an order over HTTPS with basic auth and returns id/amount/currency', async () => {
    const calls = [];
    const fetchImpl = async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 200, json: async () => ({ id: 'order_1', amount: 29900, currency: 'INR', status: 'created' }) };
    };
    const order = await createPayments(config, { fetchImpl }).createOrder({ amount: 29900, receipt: 'r1', notes: { a: 'b' } });

    expect(order).toEqual({ id: 'order_1', amount: 29900, currency: 'INR' });
    expect(calls[0].url).toBe('https://api.razorpay.com/v1/orders');
    expect(calls[0].init.headers.Authorization).toBe(`Basic ${Buffer.from('rzp_test_abc:sec').toString('base64')}`);
    expect(JSON.parse(calls[0].init.body)).toEqual({ amount: 29900, currency: 'INR', receipt: 'r1', notes: { a: 'b' } });
  });

  it('turns a Razorpay error response into a clear 502 PAYMENT_PROVIDER_ERROR', async () => {
    const fetchImpl = async () => ({ ok: false, status: 400, json: async () => ({ error: { description: 'receipt too long' } }) });
    await expect(createPayments(config, { fetchImpl }).createOrder({ amount: 1, receipt: 'r' })).rejects.toMatchObject({
      status: 502,
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });

  it('turns a network failure into the same clear error (instead of crashing)', async () => {
    const fetchImpl = async () => {
      throw new TypeError('fetch failed');
    };
    await expect(createPayments(config, { fetchImpl }).createOrder({ amount: 1, receipt: 'r' })).rejects.toMatchObject({
      status: 502,
      code: 'PAYMENT_PROVIDER_ERROR',
    });
  });
});
