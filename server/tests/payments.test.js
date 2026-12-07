import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { makeApp, loginAs, courseData } from './helpers.js';
import { fakeMailer } from '../src/services/mailer.js';
import { fakePayments } from '../src/services/payments.js';
import { Course } from '../src/models/Course.js';
import { Enrollment } from '../src/models/Enrollment.js';
import { Payment } from '../src/models/Payment.js';

let app;
let mailer;
let payments;
let paid;
let free;

beforeEach(async () => {
  mailer = fakeMailer();
  payments = fakePayments();
  app = makeApp({ mailer, payments });
  paid = await Course.create(courseData({ title: 'Paid Course', slug: 'paid-course', price: 49900 }));
  free = await Course.create(courseData({ title: 'Free Course', slug: 'free-course', price: 0 }));
});

async function createOrder(agent, course = paid) {
  const res = await agent.post(`/api/enroll/${course._id}/order`);
  expect(res.status).toBe(200);
  return res.body;
}

const verifyBody = (orderId, paymentId = 'pay_test_1') => ({
  orderId,
  paymentId,
  signature: payments.signCheckout(orderId, paymentId),
});

describe('enrollment orders', () => {
  it('requires login', async () => {
    expect((await request(app).post(`/api/enroll/${paid._id}/order`)).status).toBe(401);
  });

  it('enrolls in a free course directly without payment', async () => {
    const { agent, user } = await loginAs(app);
    const res = await agent.post(`/api/enroll/${free._id}/order`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ enrolled: true, slug: 'free-course' });
    expect(await Enrollment.countDocuments({ user: user._id, course: free._id })).toBe(1);
    expect(mailer.sent.at(-1)).toMatchObject({ type: 'enrolled', courseTitle: 'Free Course', amount: 'Free' });
  });

  it('creates a Razorpay order for the server-side course price', async () => {
    const { agent, user } = await loginAs(app);
    const body = await createOrder(agent);
    expect(body).toMatchObject({ amount: 49900, currency: 'INR', keyId: 'rzp_test_fake', course: { title: 'Paid Course' } });
    expect(body.orderId).toMatch(/^order_/);
    const payment = await Payment.findOne({ razorpayOrderId: body.orderId });
    expect(payment).toMatchObject({ status: 'created', amount: 49900 });
    expect(payment.user.toString()).toBe(user._id.toString());
  });

  it('rejects unpublished courses, unverified users and already-enrolled users', async () => {
    const draft = await Course.create(courseData({ isPublished: false }));
    const { agent } = await loginAs(app);
    expect((await agent.post(`/api/enroll/${draft._id}/order`)).status).toBe(404);

    await agent.post(`/api/enroll/${free._id}/order`);
    const again = await agent.post(`/api/enroll/${free._id}/order`);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_ENROLLED');

    const { agent: unverified } = await loginAs(app, { isVerified: false });
    const res = await unverified.post(`/api/enroll/${paid._id}/order`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });
});

describe('payment verification', () => {
  it('valid signature → payment paid, enrolled, email sent', async () => {
    const { agent, user } = await loginAs(app);
    const { orderId } = await createOrder(agent);

    const res = await agent.post('/api/enroll/verify').send(verifyBody(orderId));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ enrolled: true, slug: 'paid-course' });

    const payment = await Payment.findOne({ razorpayOrderId: orderId });
    expect(payment).toMatchObject({ status: 'paid', razorpayPaymentId: 'pay_test_1' });
    const enrollment = await Enrollment.findOne({ user: user._id, course: paid._id });
    expect(enrollment.payment.toString()).toBe(payment._id.toString());
    expect(mailer.sent.at(-1)).toMatchObject({ type: 'enrolled', amount: '₹499' });
  });

  it('forged signature → 400 PAYMENT_INVALID, payment failed, no enrollment', async () => {
    const { agent, user } = await loginAs(app);
    const { orderId } = await createOrder(agent);

    const res = await agent.post('/api/enroll/verify').send({ orderId, paymentId: 'pay_x', signature: 'f'.repeat(64) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PAYMENT_INVALID');
    expect((await Payment.findOne({ razorpayOrderId: orderId })).status).toBe('failed');
    expect(await Enrollment.countDocuments({ user: user._id })).toBe(0);
  });

  it("cannot verify another user's order", async () => {
    const { agent: alice } = await loginAs(app);
    const { agent: mallory, user: malloryUser } = await loginAs(app);
    const { orderId } = await createOrder(alice);

    const res = await mallory.post('/api/enroll/verify').send(verifyBody(orderId));
    expect(res.status).toBe(404);
    expect(await Enrollment.countDocuments({ user: malloryUser._id })).toBe(0);
  });

  it('verify twice + webhook → exactly one enrollment and one enrollment email', async () => {
    const { agent, user } = await loginAs(app);
    const { orderId } = await createOrder(agent);

    const results = await Promise.all([
      agent.post('/api/enroll/verify').send(verifyBody(orderId)),
      agent.post('/api/enroll/verify').send(verifyBody(orderId)),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);

    const event = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_test_1', order_id: orderId, status: 'captured' } } } };
    const raw = JSON.stringify(event);
    const hook = await request(app)
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', payments.signWebhook(raw))
      .send(raw);
    expect(hook.status).toBe(200);

    expect(await Enrollment.countDocuments({ user: user._id, course: paid._id })).toBe(1);
    expect(mailer.sent.filter((m) => m.type === 'enrolled')).toHaveLength(1);
  });

  it('a paid order cannot be marked failed afterwards', async () => {
    const { agent } = await loginAs(app);
    const { orderId } = await createOrder(agent);
    await agent.post('/api/enroll/verify').send(verifyBody(orderId));
    await agent.post('/api/enroll/failed').send({ orderId, reason: 'dismissed' });
    expect((await Payment.findOne({ razorpayOrderId: orderId })).status).toBe('paid');
  });

  it('dismissed checkout marks the payment failed', async () => {
    const { agent } = await loginAs(app);
    const { orderId } = await createOrder(agent);
    const res = await agent.post('/api/enroll/failed').send({ orderId, reason: 'dismissed' });
    expect(res.status).toBe(200);
    expect((await Payment.findOne({ razorpayOrderId: orderId })).status).toBe('failed');
  });
});

describe('razorpay webhook', () => {
  const send = (raw, signature) =>
    request(app).post('/api/webhooks/razorpay').set('Content-Type', 'application/json').set('x-razorpay-signature', signature).send(raw);

  it('rejects a bad signature', async () => {
    const res = await send(JSON.stringify({ event: 'payment.captured' }), 'bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('WEBHOOK_INVALID');
  });

  it('payment.captured enrolls the user even if the tab was closed before verify', async () => {
    const { agent, user } = await loginAs(app);
    const { orderId } = await createOrder(agent);
    const raw = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_w', order_id: orderId } } } });
    expect((await send(raw, payments.signWebhook(raw))).status).toBe(200);
    expect(await Enrollment.countDocuments({ user: user._id, course: paid._id })).toBe(1);
    expect((await Payment.findOne({ razorpayOrderId: orderId })).razorpayPaymentId).toBe('pay_w');
  });

  it('payment.failed marks the payment failed; unknown orders and events are acknowledged', async () => {
    const { agent } = await loginAs(app);
    const { orderId } = await createOrder(agent);
    const failed = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: 'pay_f', order_id: orderId } } } });
    expect((await send(failed, payments.signWebhook(failed))).status).toBe(200);
    expect((await Payment.findOne({ razorpayOrderId: orderId })).status).toBe('failed');

    const unknown = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'p', order_id: 'order_nope' } } } });
    expect((await send(unknown, payments.signWebhook(unknown))).status).toBe(200);
    const other = JSON.stringify({ event: 'refund.created', payload: {} });
    expect((await send(other, payments.signWebhook(other))).status).toBe(200);
  });
});
