// LearnLoop — /api/enroll: create an order (or enroll free), verify checkout, record failures.
import { Router } from 'express';
import { z } from 'zod';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Payment } from '../models/Payment.js';
import { AppError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import { grantAccess, notifyEnrolled, fulfilPayment, failPayment } from '../services/enrollment.js';

const verifyBody = z.object({
  orderId: z.string().min(1).max(100),
  paymentId: z.string().min(1).max(100),
  signature: z.string().min(1).max(200),
});

const failedBody = z.object({ orderId: z.string().min(1).max(100), reason: z.string().max(200).optional().default('cancelled') });

function requireVerified(req, res, next) {
  if (!req.user.isVerified) return next(new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email before enrolling'));
  next();
}

export function enrollRouter() {
  const router = Router();
  router.use(requireAuth, requireVerified);

  router.post('/:courseId/order', async (req, res) => {
    const { mailer, payments, config } = req.app.locals;
    const course = await Course.findOne({ _id: req.params.courseId, isPublished: true });
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');

    if (await Enrollment.exists({ user: req.user._id, course: course._id })) {
      throw new AppError(409, 'ALREADY_ENROLLED', 'You are already enrolled in this course');
    }

    if (course.price === 0) {
      const { created } = await grantAccess({ userId: req.user._id, courseId: course._id });
      if (created) await notifyEnrolled({ mailer, clientUrl: config.CLIENT_URL, userId: req.user._id, courseId: course._id, amount: 0 });
      return res.json({ enrolled: true, slug: course.slug });
    }

    // The amount always comes from the database, never from the client.
    const order = await payments.createOrder({
      amount: course.price,
      receipt: `c${course._id.toString().slice(-8)}u${req.user._id.toString().slice(-8)}${Date.now().toString(36)}`.slice(0, 40),
      notes: { courseId: course._id.toString(), userId: req.user._id.toString() },
    });

    await Payment.create({
      user: req.user._id,
      course: course._id,
      razorpayOrderId: order.id,
      amount: order.amount,
      currency: order.currency,
    });

    res.json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: payments.keyId, course: { title: course.title, slug: course.slug } });
  });

  router.post('/verify', async (req, res) => {
    const { mailer, payments, config } = req.app.locals;
    const body = verifyBody.parse(req.body);

    const payment = await Payment.findOne({ razorpayOrderId: body.orderId, user: req.user._id }).populate('course', 'slug');
    if (!payment) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');

    if (!payments.verifySignature(body)) {
      await failPayment({ _id: payment._id }, 'signature mismatch');
      throw new AppError(400, 'PAYMENT_INVALID', 'Payment could not be verified. If money was deducted, it will be refunded by Razorpay');
    }

    await fulfilPayment({
      payment: { ...payment.toObject(), course: payment.course._id },
      razorpayPaymentId: body.paymentId,
      mailer,
      clientUrl: config.CLIENT_URL,
    });
    res.json({ enrolled: true, slug: payment.course.slug });
  });

  router.post('/failed', async (req, res) => {
    const { orderId, reason } = failedBody.parse(req.body);
    await failPayment({ razorpayOrderId: orderId, user: req.user._id }, reason);
    res.json({ ok: true });
  });

  return router;
}
