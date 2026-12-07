// LearnLoop — POST /api/webhooks/razorpay (raw body). Backup path: enrolls users even if they closed the tab.
import express, { Router } from 'express';
import { Payment } from '../models/Payment.js';
import { AppError } from '../middleware/error.js';
import { fulfilPayment, failPayment } from '../services/enrollment.js';

export function webhooksRouter() {
  const router = Router();

  router.post('/razorpay', express.raw({ type: '*/*', limit: '1mb' }), async (req, res) => {
    const { payments, mailer, config } = req.app.locals;
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
    const signature = req.get('x-razorpay-signature') ?? '';

    if (!payments.verifyWebhook(raw, signature)) {
      throw new AppError(400, 'WEBHOOK_INVALID', 'Invalid webhook signature');
    }

    let event;
    try {
      event = JSON.parse(raw);
    } catch {
      throw new AppError(400, 'BAD_JSON', 'Webhook body is not valid JSON');
    }

    const entity = event?.payload?.payment?.entity;
    if (entity?.order_id) {
      if (event.event === 'payment.captured') {
        const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
        if (payment) await fulfilPayment({ payment, razorpayPaymentId: entity.id, mailer, clientUrl: config.CLIENT_URL });
      } else if (event.event === 'payment.failed') {
        await failPayment({ razorpayOrderId: entity.order_id }, entity.error_description ?? 'failed at Razorpay');
      }
    }

    // Always acknowledge valid webhooks so Razorpay doesn't retry forever.
    res.json({ ok: true });
  });

  return router;
}
