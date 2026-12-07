import { describe, it, expect } from 'vitest';
import bcrypt from 'bcryptjs';
import { runSeed, DEMO_USER_EMAIL, DEMO_ADMIN_EMAIL } from '../src/seed.js';
import { User } from '../src/models/User.js';
import { Course } from '../src/models/Course.js';
import { Enrollment } from '../src/models/Enrollment.js';

const env = {
  ADMIN_EMAIL: 'Owner@Example.com',
  ADMIN_PASSWORD: 'owner-pass-123',
  DEMO_PASSWORD: 'demo-pass-123',
  SAMPLE_VIDEO_URLS: 'https://res.cloudinary.com/x/video/upload/a.mp4, https://res.cloudinary.com/x/video/upload/b.mp4',
};

describe('seed', () => {
  it('creates admin, demo admin, demo user and 6 published courses with videos — idempotently', async () => {
    await runSeed({ env });
    await runSeed({ env });

    expect(await User.countDocuments()).toBe(3);
    const owner = await User.findOne({ email: 'owner@example.com' });
    expect(owner).toMatchObject({ role: 'admin', isDemo: false, isVerified: true });
    expect(await bcrypt.compare('owner-pass-123', owner.passwordHash)).toBe(true);

    expect(await User.findOne({ email: DEMO_ADMIN_EMAIL })).toMatchObject({ role: 'admin', isDemo: true, isVerified: true });
    expect(await User.findOne({ email: DEMO_USER_EMAIL })).toMatchObject({ role: 'user', isDemo: true, isVerified: true });

    const courses = await Course.find();
    expect(courses).toHaveLength(6);
    expect(courses.every((c) => c.isPublished)).toBe(true);
    expect(courses.filter((c) => c.price === 0)).toHaveLength(2);
    const lessons = courses.flatMap((c) => c.modules.flatMap((m) => m.lessons));
    expect(lessons.length).toBeGreaterThanOrEqual(18);
    expect(lessons.every((l) => l.videoUrl.startsWith('https://res.cloudinary.com/x/'))).toBe(true);
  });

  it('--reset removes enrollments and recreates courses', async () => {
    await runSeed({ env });
    const demo = await User.findOne({ email: DEMO_USER_EMAIL });
    const course = await Course.findOne();
    await Enrollment.create({ user: demo._id, course: course._id });

    await runSeed({ env, reset: true });
    expect(await Enrollment.countDocuments()).toBe(0);
    expect(await Course.countDocuments()).toBe(6);
  });

  it('uses each lesson’s own uploaded video and real duration when a lesson video map is given', async () => {
    const lessonVideos = {
      'react-essentials-build-real-uis': {
        'JSX without fear': { url: 'https://res.cloudinary.com/me/video/upload/jsx.mp4', publicId: 'learnloop/lessons/jsx', durationSec: 39 },
      },
    };
    await runSeed({ env, lessonVideos });
    const react = await Course.findOne({ slug: 'react-essentials-build-real-uis' });
    const jsx = react.modules[0].lessons.find((l) => l.title === 'JSX without fear');
    expect(jsx).toMatchObject({ videoUrl: 'https://res.cloudinary.com/me/video/upload/jsx.mp4', videoPublicId: 'learnloop/lessons/jsx', durationSec: 39 });
    const other = react.modules[0].lessons.find((l) => l.title === 'Props and composition');
    expect(other.videoUrl.startsWith('https://res.cloudinary.com/x/')).toBe(true); // falls back to SAMPLE_VIDEO_URLS
  });

  it('refuses to run without admin credentials', async () => {
    await expect(runSeed({ env: { ...env, ADMIN_PASSWORD: '' } })).rejects.toThrow(/ADMIN_PASSWORD/);
  });
});
