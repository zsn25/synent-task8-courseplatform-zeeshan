import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { makeApp, loginAs, courseData } from './helpers.js';
import { fakeMailer } from '../src/services/mailer.js';
import { fakePayments } from '../src/services/payments.js';
import { Course } from '../src/models/Course.js';
import { Enrollment } from '../src/models/Enrollment.js';
import { Payment } from '../src/models/Payment.js';

let app;
let course;
let lessonIds;

beforeEach(async () => {
  app = makeApp({ mailer: fakeMailer(), payments: fakePayments() });
  course = await Course.create(
    courseData({
      title: 'Node Basics',
      slug: 'node-basics',
      modules: [
        { title: 'M1', lessons: [{ title: 'L1', videoUrl: 'https://res.cloudinary.com/x/1.mp4', durationSec: 60 }, { title: 'L2', videoUrl: 'https://res.cloudinary.com/x/2.mp4', durationSec: 60 }] },
        { title: 'M2', lessons: [{ title: 'L3', videoUrl: 'https://res.cloudinary.com/x/3.mp4', durationSec: 60 }, { title: 'L4', videoUrl: 'https://res.cloudinary.com/x/4.mp4', durationSec: 60 }] },
      ],
    })
  );
  lessonIds = course.lessonIds();
});

const complete = (agent, lessonId, completed = true) =>
  agent.post(`/api/learn/node-basics/lessons/${lessonId}/complete`).send({ completed });

describe('learning access', () => {
  it('non-enrolled users get 403 NOT_ENROLLED and no video URLs', async () => {
    const { agent } = await loginAs(app);
    const res = await agent.get('/api/learn/node-basics');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_ENROLLED');
    expect(JSON.stringify(res.body)).not.toContain('cloudinary');
  });

  it('enrolled users get the full course with video URLs and their progress', async () => {
    const { agent, user } = await loginAs(app);
    await Enrollment.create({ user: user._id, course: course._id });
    const res = await agent.get('/api/learn/node-basics');
    expect(res.status).toBe(200);
    expect(res.body.course.modules[0].lessons[0].videoUrl).toContain('cloudinary');
    expect(res.body).toMatchObject({ completedLessons: [], progress: 0 });
  });

  it('admins can open any course (even unpublished) without enrolling', async () => {
    const { agent } = await loginAs(app, { role: 'admin' });
    await Course.updateOne({ _id: course._id }, { isPublished: false });
    expect((await agent.get('/api/learn/node-basics')).status).toBe(200);
  });
});

describe('progress', () => {
  it('marks lessons complete / incomplete and reports progress', async () => {
    const { agent, user } = await loginAs(app);
    await Enrollment.create({ user: user._id, course: course._id });

    let res = await complete(agent, lessonIds[0]);
    expect(res.body).toEqual({ completedLessons: [lessonIds[0]], progress: 25, lastLessonId: lessonIds[0] });

    await complete(agent, lessonIds[0]); // idempotent
    res = await complete(agent, lessonIds[1]);
    expect(res.body.progress).toBe(50);

    res = await complete(agent, lessonIds[0], false);
    expect(res.body).toMatchObject({ completedLessons: [lessonIds[1]], progress: 25 });
  });

  it('rejects lessons from another course and requires enrollment', async () => {
    const { agent, user } = await loginAs(app);
    expect((await complete(agent, lessonIds[0])).status).toBe(403);
    await Enrollment.create({ user: user._id, course: course._id });
    const res = await complete(agent, '64b000000000000000000000');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('LESSON_NOT_FOUND');
  });

  it('progress stays correct and ≤ 100 when the admin deletes a completed lesson', async () => {
    const { agent, user } = await loginAs(app);
    await Enrollment.create({ user: user._id, course: course._id });
    for (const id of lessonIds) await complete(agent, id);
    expect((await agent.get('/api/learn/node-basics')).body.progress).toBe(100);

    const fresh = await Course.findById(course._id);
    fresh.modules[0].lessons.id(lessonIds[0]).deleteOne();
    await fresh.save();

    const res = await agent.get('/api/learn/node-basics');
    expect(res.body.progress).toBe(100); // 3 of 3 remaining lessons done
    expect(res.body.completedLessons).toHaveLength(3);

    const mine = await agent.get('/api/me/courses');
    expect(mine.body.items[0].progress).toBe(100);
  });

  it('my courses lists enrollments with progress, newest first', async () => {
    const { agent, user } = await loginAs(app);
    const other = await Course.create(courseData({ title: 'Other', slug: 'other' }));
    await Enrollment.create({ user: user._id, course: course._id, enrolledAt: new Date('2026-01-01') });
    await Enrollment.create({ user: user._id, course: other._id, enrolledAt: new Date('2026-02-01') });
    await complete(agent, lessonIds[0]);

    const res = await agent.get('/api/me/courses');
    expect(res.status).toBe(200);
    expect(res.body.items.map((c) => c.slug)).toEqual(['other', 'node-basics']);
    expect(res.body.items[1]).toMatchObject({ progress: 25, lessonCount: 4, lastLessonId: lessonIds[0] });
    expect(JSON.stringify(res.body)).not.toContain('videoUrl');
  });
});

describe('admin insights', () => {
  it('stats count users, courses, enrollments and revenue from paid payments only', async () => {
    const { agent, user } = await loginAs(app, { role: 'admin' });
    await Enrollment.create({ user: user._id, course: course._id });
    await Payment.create([
      { user: user._id, course: course._id, razorpayOrderId: 'o1', amount: 49900, status: 'paid' },
      { user: user._id, course: course._id, razorpayOrderId: 'o2', amount: 99900, status: 'failed' },
      { user: user._id, course: course._id, razorpayOrderId: 'o3', amount: 10000, status: 'created' },
    ]);
    const res = await agent.get('/api/admin/stats');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ users: 1, verifiedUsers: 1, courses: 1, publishedCourses: 1, enrollments: 1, revenue: 49900 });
  });

  it('lists users with enrollment counts and enrollments with payment info', async () => {
    const { agent, user } = await loginAs(app, { role: 'admin', name: 'Admin' });
    const pay = await Payment.create({ user: user._id, course: course._id, razorpayOrderId: 'o1', razorpayPaymentId: 'pay_1', amount: 49900, status: 'paid' });
    await Enrollment.create({ user: user._id, course: course._id, payment: pay._id });

    const users = await agent.get('/api/admin/users');
    expect(users.body.items[0]).toMatchObject({ name: 'Admin', enrollmentCount: 1, isVerified: true });
    expect(JSON.stringify(users.body)).not.toContain('passwordHash');

    const enrollments = await agent.get('/api/admin/enrollments');
    expect(enrollments.body.items[0]).toMatchObject({ user: { name: 'Admin' }, course: { title: 'Node Basics' }, amount: 49900, paymentId: 'pay_1' });
  });

  it('is admin-only', async () => {
    const { agent } = await loginAs(app);
    expect((await agent.get('/api/admin/stats')).status).toBe(403);
    expect((await agent.get('/api/admin/users')).status).toBe(403);
  });
});
