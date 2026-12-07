// LearnLoop — learning: my courses, full course content for enrolled users, lesson completion.
import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { AppError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';

/**
 * Progress only counts completed lessons that still exist in the course,
 * so it stays correct (and ≤ 100) after an admin deletes lessons.
 */
export function computeProgress(course, completedLessons) {
  const existing = new Set(course.lessonIds());
  const completed = completedLessons.map(String).filter((id) => existing.has(id));
  const progress = existing.size === 0 ? 0 : Math.round((100 * completed.length) / existing.size);
  return { completed, progress };
}

async function loadForLearner(req) {
  const isAdmin = req.user.role === 'admin';
  const course = await Course.findOne({ slug: req.params.slug.toLowerCase() });
  if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');

  const enrollment = await Enrollment.findOne({ user: req.user._id, course: course._id });
  if (!enrollment && !isAdmin) throw new AppError(403, 'NOT_ENROLLED', 'Enroll in this course to access its lessons');
  return { course, enrollment };
}

const completeBody = z.object({ completed: z.boolean() });

export function meRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/courses', async (req, res) => {
    const enrollments = await Enrollment.find({ user: req.user._id }).sort({ enrolledAt: -1 }).populate('course');
    const items = enrollments
      .filter((e) => e.course) // course deleted
      .map((e) => {
        const c = e.course;
        const { progress } = computeProgress(c, e.completedLessons);
        return {
          _id: c._id,
          title: c.title,
          slug: c.slug,
          category: c.category,
          level: c.level,
          thumbnailUrl: c.thumbnailUrl,
          lessonCount: c.lessonIds().length,
          progress,
          lastLessonId: e.lastLessonId?.toString() ?? null,
          enrolledAt: e.enrolledAt,
        };
      });
    res.json({ items });
  });

  return router;
}

export function learnRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/:slug', async (req, res) => {
    const { course, enrollment } = await loadForLearner(req);
    const { completed, progress } = computeProgress(course, enrollment?.completedLessons ?? []);
    res.json({
      course: course.toObject({ versionKey: false }),
      completedLessons: completed,
      progress,
      lastLessonId: enrollment?.lastLessonId?.toString() ?? null,
      enrolled: Boolean(enrollment),
    });
  });

  router.post('/:slug/lessons/:lessonId/complete', async (req, res) => {
    const { completed } = completeBody.parse(req.body);
    const { course, enrollment } = await loadForLearner(req);
    if (!enrollment) throw new AppError(403, 'NOT_ENROLLED', 'Enroll in this course to track progress');

    const { lessonId } = req.params;
    if (!mongoose.isValidObjectId(lessonId) || !course.lessonIds().includes(lessonId)) {
      throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found in this course');
    }

    const update = completed
      ? { $addToSet: { completedLessons: lessonId }, $set: { lastLessonId: lessonId } }
      : { $pull: { completedLessons: new mongoose.Types.ObjectId(lessonId) } };
    const updated = await Enrollment.findByIdAndUpdate(enrollment._id, update, { new: true });

    const result = computeProgress(course, updated.completedLessons);
    res.json({ completedLessons: result.completed, progress: result.progress, lastLessonId: updated.lastLessonId?.toString() ?? null });
  });

  return router;
}
