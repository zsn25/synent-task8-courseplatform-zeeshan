// LearnLoop — /api/admin/courses: course, module and lesson management + upload signing.
import { Router } from 'express';
import { z } from 'zod';
import { Course, CATEGORIES, LEVELS } from '../../models/Course.js';
import { Enrollment } from '../../models/Enrollment.js';
import { AppError } from '../../middleware/error.js';
import { buildCatalogFilter, paginateCourses } from '../courses.js';

const httpsUrl = z.string().trim().url().refine((u) => u.startsWith('https://'), 'Must be an https:// URL');
const optionalHttpsUrl = z.union([httpsUrl, z.literal('')]);

const courseBody = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(5000),
  category: z.enum(CATEGORIES),
  level: z.enum(LEVELS),
  price: z.number().int().min(0).max(10_000_000), // paise
  thumbnailUrl: optionalHttpsUrl.optional().default(''),
});

const moduleBody = z.object({ title: z.string().trim().min(1, 'Module title is required').max(140) });

const lessonBody = z.object({
  title: z.string().trim().min(1, 'Lesson title is required').max(140),
  videoUrl: optionalHttpsUrl.optional().default(''),
  videoPublicId: z.string().max(300).optional().default(''),
  durationSec: z.number().min(0).max(24 * 3600).optional().default(0),
});

const reorderBody = z.object({
  modules: z.array(z.object({ id: z.string(), lessons: z.array(z.string()) })),
});

export const slugify = (title) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'course';

async function uniqueSlug(title) {
  const base = slugify(title);
  const taken = new Set((await Course.find({ slug: new RegExp(`^${base}(-\\d+)?$`) }, 'slug').lean()).map((c) => c.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

async function loadCourse(id) {
  const course = await Course.findById(id);
  if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
  return course;
}

function findModule(course, moduleId) {
  const mod = course.modules.id(moduleId);
  if (!mod) throw new AppError(404, 'MODULE_NOT_FOUND', 'Module not found');
  return mod;
}

function findLesson(mod, lessonId) {
  const lesson = mod.lessons.id(lessonId);
  if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', 'Lesson not found');
  return lesson;
}

/** Keep `order` fields in sync with array positions. */
function renumber(course) {
  course.modules.forEach((m, i) => {
    m.order = i;
    m.lessons.forEach((l, j) => {
      l.order = j;
    });
  });
}

const sameSet = (a, b) => a.length === b.length && new Set(a).size === a.length && a.every((x) => b.includes(x));

export function adminCoursesRouter() {
  const router = Router();

  router.get('/', async (req, res) => {
    const q = z
      .object({ q: z.string().trim().max(100).optional().default(''), page: z.coerce.number().int().min(1).optional().default(1) })
      .parse(req.query);
    res.json(await paginateCourses(buildCatalogFilter(q, { publishedOnly: false }), 'newest', q.page));
  });

  router.post('/', async (req, res) => {
    const body = courseBody.parse(req.body);
    const course = await Course.create({ ...body, slug: await uniqueSlug(body.title), isPublished: false });
    res.status(201).json({ course });
  });

  router.get('/:id', async (req, res) => {
    res.json({ course: await loadCourse(req.params.id) });
  });

  router.put('/:id', async (req, res) => {
    const body = courseBody.partial().parse(req.body);
    const course = await loadCourse(req.params.id);
    course.set(body);
    await course.save();
    res.json({ course });
  });

  router.delete('/:id', async (req, res) => {
    const course = await loadCourse(req.params.id);
    if (await Enrollment.exists({ course: course._id })) {
      throw new AppError(409, 'COURSE_HAS_ENROLLMENTS', 'Students are enrolled in this course. Unpublish it instead of deleting');
    }
    await course.deleteOne();
    res.json({ ok: true });
  });

  router.patch('/:id/publish', async (req, res) => {
    const { isPublished } = z.object({ isPublished: z.boolean() }).parse(req.body);
    const course = await loadCourse(req.params.id);
    course.isPublished = isPublished;
    await course.save();
    res.json({ course });
  });

  /* ----- modules ----- */

  router.post('/:id/modules', async (req, res) => {
    const body = moduleBody.parse(req.body);
    const course = await loadCourse(req.params.id);
    course.modules.push({ ...body, lessons: [] });
    renumber(course);
    await course.save();
    res.status(201).json({ course });
  });

  router.put('/:id/modules/:moduleId', async (req, res) => {
    const body = moduleBody.parse(req.body);
    const course = await loadCourse(req.params.id);
    findModule(course, req.params.moduleId).set(body);
    await course.save();
    res.json({ course });
  });

  router.delete('/:id/modules/:moduleId', async (req, res) => {
    const course = await loadCourse(req.params.id);
    findModule(course, req.params.moduleId).deleteOne();
    renumber(course);
    await course.save();
    res.json({ course });
  });

  /* ----- lessons ----- */

  router.post('/:id/modules/:moduleId/lessons', async (req, res) => {
    const body = lessonBody.parse(req.body);
    const course = await loadCourse(req.params.id);
    findModule(course, req.params.moduleId).lessons.push(body);
    renumber(course);
    await course.save();
    res.status(201).json({ course });
  });

  router.put('/:id/modules/:moduleId/lessons/:lessonId', async (req, res) => {
    const body = lessonBody.partial().parse(req.body);
    const course = await loadCourse(req.params.id);
    findLesson(findModule(course, req.params.moduleId), req.params.lessonId).set(body);
    await course.save();
    res.json({ course });
  });

  router.delete('/:id/modules/:moduleId/lessons/:lessonId', async (req, res) => {
    const course = await loadCourse(req.params.id);
    findLesson(findModule(course, req.params.moduleId), req.params.lessonId).deleteOne();
    renumber(course);
    await course.save();
    res.json({ course });
  });

  /* ----- reorder: the body must list exactly the existing modules and, per module, its lessons ----- */

  router.patch('/:id/reorder', async (req, res) => {
    const { modules } = reorderBody.parse(req.body);
    const course = await loadCourse(req.params.id);
    const mismatch = () => new AppError(400, 'REORDER_MISMATCH', 'The new order must contain exactly the existing modules and lessons');

    if (!sameSet(modules.map((m) => m.id), course.modules.map((m) => m._id.toString()))) throw mismatch();

    const reordered = modules.map(({ id, lessons }) => {
      const mod = course.modules.id(id);
      if (!sameSet(lessons, mod.lessons.map((l) => l._id.toString()))) throw mismatch();
      return { _id: mod._id, title: mod.title, lessons: lessons.map((lid) => mod.lessons.id(lid).toObject()) };
    });

    course.modules = reordered;
    renumber(course);
    await course.save();
    res.json({ course });
  });

  return router;
}

export function uploadsRouter() {
  const router = Router();
  router.post('/sign', (req, res) => {
    const { resourceType } = z.object({ resourceType: z.enum(['video', 'image']) }).parse(req.body);
    res.json(req.app.locals.media.signUpload({ resourceType }));
  });
  return router;
}
