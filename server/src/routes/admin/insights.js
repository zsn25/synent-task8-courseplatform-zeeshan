// LearnLoop — admin dashboard data: stats, users, enrollments.
import { Router } from 'express';
import { z } from 'zod';
import { User } from '../../models/User.js';
import { Course } from '../../models/Course.js';
import { Enrollment } from '../../models/Enrollment.js';
import { Payment } from '../../models/Payment.js';

const PAGE_SIZE = 20;
/** Demo admins (public password) must not see real people's emails: "real.person@gmail.com" → "r***@gmail.com". */
export const maskEmail = (email = '') => {
  const [local, domain] = email.split('@');
  return domain ? `${local.charAt(0)}***@${domain}` : '***';
};

const pageQuery = z.object({ page: z.coerce.number().int().min(1).max(10_000).optional().default(1) });

export function adminInsightsRouter() {
  const router = Router();

  router.get('/stats', async (req, res) => {
    const [users, verifiedUsers, courses, publishedCourses, enrollments, revenueAgg] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isVerified: true }),
      Course.countDocuments(),
      Course.countDocuments({ isPublished: true }),
      Enrollment.countDocuments(),
      Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    ]);
    res.json({ users, verifiedUsers, courses, publishedCourses, enrollments, revenue: revenueAgg[0]?.total ?? 0 });
  });

  router.get('/users', async (req, res) => {
    const { page } = pageQuery.parse(req.query);
    const [items, total] = await Promise.all([
      User.aggregate([
        { $sort: { createdAt: -1 } },
        { $skip: (page - 1) * PAGE_SIZE },
        { $limit: PAGE_SIZE },
        { $lookup: { from: 'enrollments', localField: '_id', foreignField: 'user', as: 'enr' } },
        {
          $project: {
            name: 1,
            email: 1,
            role: 1,
            isVerified: 1,
            isDemo: 1,
            createdAt: 1,
            enrollmentCount: { $size: '$enr' },
          },
        },
      ]),
      User.countDocuments(),
    ]);
    const visible = req.user.isDemo ? items.map((u) => ({ ...u, email: maskEmail(u.email) })) : items;
    res.json({ items: visible, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });
  });

  router.get('/enrollments', async (req, res) => {
    const { page } = pageQuery.parse(req.query);
    const [docs, total] = await Promise.all([
      Enrollment.find()
        .sort({ enrolledAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .populate('user', 'name email')
        .populate('course', 'title slug')
        .populate('payment', 'amount razorpayPaymentId status'),
      Enrollment.countDocuments(),
    ]);
    const items = docs.map((e) => ({
      _id: e._id,
      user: e.user ? { name: e.user.name, email: req.user.isDemo ? maskEmail(e.user.email) : e.user.email } : null,
      course: e.course ? { title: e.course.title, slug: e.course.slug } : null,
      amount: e.payment?.amount ?? 0,
      paymentId: e.payment?.razorpayPaymentId ?? null,
      enrolledAt: e.enrolledAt,
    }));
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });
  });

  return router;
}
