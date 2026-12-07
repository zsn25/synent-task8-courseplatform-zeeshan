import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { makeApp, loginAs, courseData } from './helpers.js';
import { fakeMailer } from '../src/services/mailer.js';
import { fakeMedia } from '../src/services/media.js';
import { Course } from '../src/models/Course.js';
import { Enrollment } from '../src/models/Enrollment.js';

let app;
beforeEach(() => {
  app = makeApp({ mailer: fakeMailer(), media: fakeMedia() });
});

describe('public catalog', () => {
  beforeEach(async () => {
    await Course.create([
      courseData({ title: 'React Basics', slug: 'react-basics', category: 'Web Development', level: 'beginner', price: 0 }),
      courseData({ title: 'Advanced Node', slug: 'advanced-node', category: 'Programming', level: 'advanced', price: 99900, description: 'Streams and workers' }),
      courseData({ title: 'UI Design 101', slug: 'ui-design', category: 'Design', level: 'beginner', price: 29900 }),
      courseData({ title: 'Secret Draft', slug: 'secret-draft', isPublished: false }),
    ]);
  });

  it('lists only published courses with lesson counts and no modules', async () => {
    const res = await request(app).get('/api/courses');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.items.map((c) => c.slug)).not.toContain('secret-draft');
    const item = res.body.items[0];
    expect(item.modules).toBeUndefined();
    expect(item.lessonCount).toBe(2);
    expect(item.totalDurationSec).toBe(420);
  });

  it('searches title/description case-insensitively and filters by category, level and price', async () => {
    const q = async (qs) => (await request(app).get(`/api/courses?${qs}`)).body.items.map((c) => c.slug).sort();
    expect(await q('q=STREAMS')).toEqual(['advanced-node']);
    expect(await q('category=Design')).toEqual(['ui-design']);
    expect(await q('level=beginner')).toEqual(['react-basics', 'ui-design']);
    expect(await q('price=free')).toEqual(['react-basics']);
    expect(await q('price=paid')).toEqual(['advanced-node', 'ui-design']);
  });

  it('search text is treated literally (no regex injection)', async () => {
    const res = await request(app).get('/api/courses?q=' + encodeURIComponent('.*('));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it('sorts by price and paginates', async () => {
    const asc = (await request(app).get('/api/courses?sort=price_asc')).body.items.map((c) => c.price);
    expect(asc).toEqual([0, 29900, 99900]);
    const desc = (await request(app).get('/api/courses?sort=price_desc')).body.items.map((c) => c.price);
    expect(desc).toEqual([99900, 29900, 0]);

    const page2 = await request(app).get('/api/courses?page=2');
    expect(page2.body).toMatchObject({ page: 2, pages: 1, items: [] });
  });

  it('course detail shows the outline but never video URLs; drafts are 404', async () => {
    const res = await request(app).get('/api/courses/react-basics');
    expect(res.status).toBe(200);
    expect(res.body.course.modules[0].lessons[0].title).toBe('Welcome');
    expect(JSON.stringify(res.body)).not.toContain('videoUrl');
    expect(JSON.stringify(res.body)).not.toContain('cloudinary');

    expect((await request(app).get('/api/courses/secret-draft')).status).toBe(404);
    expect((await request(app).get('/api/courses/nope')).status).toBe(404);
  });
});

describe('admin course management', () => {
  it('requires an admin', async () => {
    expect((await request(app).get('/api/admin/courses')).status).toBe(401);
    const { agent } = await loginAs(app);
    const res = await agent.get('/api/admin/courses');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('demo admin can read but not write', async () => {
    const { agent } = await loginAs(app, { role: 'admin', isDemo: true });
    expect((await agent.get('/api/admin/courses')).status).toBe(200);
    const res = await agent.post('/api/admin/courses').send({ title: 'x' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('DEMO_READ_ONLY');
  });

  it('admin creates a course with unique slugs, adds modules/lessons, reorders and publishes', async () => {
    const { agent } = await loginAs(app, { role: 'admin' });
    const base = { title: 'Intro to JS', description: 'A friendly start to JavaScript.', category: 'Programming', level: 'beginner', price: 19900 };

    const a = await agent.post('/api/admin/courses').send(base);
    expect(a.status).toBe(201);
    expect(a.body.course).toMatchObject({ slug: 'intro-to-js', isPublished: false });
    const b = await agent.post('/api/admin/courses').send(base);
    expect(b.body.course.slug).toBe('intro-to-js-2');

    const id = a.body.course._id;
    const m1 = await agent.post(`/api/admin/courses/${id}/modules`).send({ title: 'Basics' });
    const m2 = await agent.post(`/api/admin/courses/${id}/modules`).send({ title: 'Functions' });
    expect(m2.status).toBe(201);
    const [mod1, mod2] = m2.body.course.modules;
    expect(mod1.title).toBe('Basics');

    const l1 = await agent
      .post(`/api/admin/courses/${id}/modules/${mod1._id}/lessons`)
      .send({ title: 'Variables', videoUrl: 'https://res.cloudinary.com/x/video/upload/v.mp4', durationSec: 95 });
    expect(l1.status).toBe(201);
    const l2 = await agent
      .post(`/api/admin/courses/${id}/modules/${mod1._id}/lessons`)
      .send({ title: 'Types', videoUrl: 'https://res.cloudinary.com/x/video/upload/t.mp4', durationSec: 60 });
    const lessons = l2.body.course.modules[0].lessons;

    const edit = await agent
      .put(`/api/admin/courses/${id}/modules/${mod1._id}/lessons/${lessons[0]._id}`)
      .send({ title: 'Variables & constants' });
    expect(edit.body.course.modules[0].lessons[0].title).toBe('Variables & constants');

    const reorder = await agent.patch(`/api/admin/courses/${id}/reorder`).send({
      modules: [
        { id: mod2._id, lessons: [] },
        { id: mod1._id, lessons: [lessons[1]._id, lessons[0]._id] },
      ],
    });
    expect(reorder.status).toBe(200);
    expect(reorder.body.course.modules.map((m) => m.title)).toEqual(['Functions', 'Basics']);
    expect(reorder.body.course.modules[1].lessons.map((l) => l.title)).toEqual(['Types', 'Variables & constants']);

    const pub = await agent.patch(`/api/admin/courses/${id}/publish`).send({ isPublished: true });
    expect(pub.body.course.isPublished).toBe(true);
    expect((await request(app).get('/api/courses/intro-to-js')).status).toBe(200);

    const delLesson = await agent.delete(`/api/admin/courses/${id}/modules/${mod1._id}/lessons/${lessons[1]._id}`);
    expect(delLesson.body.course.modules[1].lessons).toHaveLength(1);
    const delModule = await agent.delete(`/api/admin/courses/${id}/modules/${mod2._id}`);
    expect(delModule.body.course.modules).toHaveLength(1);
  });

  it('reorder must list exactly the existing modules and lessons', async () => {
    const { agent } = await loginAs(app, { role: 'admin' });
    const course = await Course.create(courseData());
    const res = await agent.patch(`/api/admin/courses/${course._id}/reorder`).send({ modules: [] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('REORDER_MISMATCH');
  });

  it('lesson video URL must be https', async () => {
    const { agent } = await loginAs(app, { role: 'admin' });
    const course = await Course.create(courseData());
    const res = await agent
      .post(`/api/admin/courses/${course._id}/modules/${course.modules[0]._id}/lessons`)
      .send({ title: 'Bad', videoUrl: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
  });

  it('cannot delete a course that has enrollments, can delete one that has none', async () => {
    const { agent, user } = await loginAs(app, { role: 'admin' });
    const withStudents = await Course.create(courseData());
    const empty = await Course.create(courseData());
    await Enrollment.create({ user: user._id, course: withStudents._id });

    const blocked = await agent.delete(`/api/admin/courses/${withStudents._id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('COURSE_HAS_ENROLLMENTS');
    expect((await agent.delete(`/api/admin/courses/${empty._id}`)).status).toBe(200);
  });

  it('admin course detail includes drafts and video URLs', async () => {
    const { agent } = await loginAs(app, { role: 'admin' });
    const draft = await Course.create(courseData({ isPublished: false }));
    const res = await agent.get(`/api/admin/courses/${draft._id}`);
    expect(res.status).toBe(200);
    expect(res.body.course.modules[0].lessons[0].videoUrl).toContain('cloudinary');
  });

  it('signs Cloudinary uploads for admins', async () => {
    const { agent } = await loginAs(app, { role: 'admin' });
    const res = await agent.post('/api/admin/uploads/sign').send({ resourceType: 'video' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ cloudName: 'demo', apiKey: 'key', folder: 'learnloop/videos', resourceType: 'video' });
    expect(res.body.signature).toMatch(/^[a-f0-9]{40}$/);
  });
});
