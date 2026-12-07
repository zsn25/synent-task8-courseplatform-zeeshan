// LearnLoop — the one place that grants course access. Safe to call many times for the same purchase.
import { Enrollment } from '../models/Enrollment.js';
import { Payment } from '../models/Payment.js';
import { Course } from '../models/Course.js';
import { User } from '../models/User.js';

export const formatINR = (paise) =>
  paise === 0 ? 'Free' : `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/**
 * Creates the enrollment if it doesn't exist yet. Returns { created: boolean }.
 * The unique (user, course) index makes concurrent calls safe: the loser gets E11000 and is treated as "exists".
 */
export async function grantAccess({ userId, courseId, paymentId = null }) {
  try {
    const result = await Enrollment.updateOne(
      { user: userId, course: courseId },
      { $setOnInsert: { user: userId, course: courseId, payment: paymentId, enrolledAt: new Date() } },
      { upsert: true }
    );
    return { created: result.upsertedCount === 1 };
  } catch (err) {
    if (err?.code === 11000) return { created: false };
    throw err;
  }
}

/** Sends the confirmation email only for a newly created enrollment. */
export async function notifyEnrolled({ mailer, clientUrl, userId, courseId, amount }) {
  const [user, course] = await Promise.all([User.findById(userId), Course.findById(courseId)]);
  if (!user || !course) return;
  await mailer.send({
    type: 'enrolled',
    to: user.email,
    name: user.name,
    courseTitle: course.title,
    amount: formatINR(amount),
    link: `${clientUrl}/learn/${course.slug}`,
  });
}

/**
 * Marks a payment as paid (once) and grants access. Used by both the checkout verify call and the webhook.
 * @returns {Promise<{ created: boolean }>}
 */
export async function fulfilPayment({ payment, razorpayPaymentId, mailer, clientUrl }) {
  await Payment.updateOne(
    { _id: payment._id, status: { $ne: 'paid' } },
    { $set: { status: 'paid', razorpayPaymentId, failureReason: '' } }
  );
  const { created } = await grantAccess({ userId: payment.user, courseId: payment.course, paymentId: payment._id });
  if (created) await notifyEnrolled({ mailer, clientUrl, userId: payment.user, courseId: payment.course, amount: payment.amount });
  return { created };
}

/** Marks a payment failed unless it has already been paid. */
export async function failPayment(orderQuery, reason) {
  await Payment.updateOne({ ...orderQuery, status: { $ne: 'paid' } }, { $set: { status: 'failed', failureReason: reason.slice(0, 200) } });
}
