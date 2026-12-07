// LearnLoop — public course catalog: GET /api/courses, GET /api/courses/:slug
import { Router } from 'express';
import { z } from 'zod';
import { Course, CATEGORIES, LEVELS, cardStages, publicOutline } from '../models/Course.js';
import { AppError } from '../middleware/error.js';

export const PAGE_SIZE = 12;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const listQuery = z.object({
  q: z.string().trim().max(100).optional().default(''),
  category: z.enum(CATEGORIES).optional(),
  level: z.enum(LEVELS).optional(),
  price: z.enum(['free', 'paid']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).optional().default('newest'),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
});

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
};

/** Builds the Mongo filter for a catalog query (shared with the admin list). */
export function buildCatalogFilter({ q, category, level, price }, { publishedOnly = true } = {}) {
  const filter = {};
  if (publishedOnly) filter.isPublished = true;
  if (category) filter.category = category;
  if (level) filter.level = level;
  if (price === 'free') filter.price = 0;
  if (price === 'paid') filter.price = { $gt: 0 };
  if (q) {
    const re = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: re }, { description: re }];
  }
  return filter;
}

export async function paginateCourses(filter, sort, page) {
  const [items, total] = await Promise.all([
    Course.aggregate([{ $match: filter }, { $sort: SORTS[sort] }, { $skip: (page - 1) * PAGE_SIZE }, { $limit: PAGE_SIZE }, ...cardStages]),
    Course.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export function coursesRouter() {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = listQuery.parse(req.query);
    res.json(await paginateCourses(buildCatalogFilter(query), query.sort, query.page));
  });

  router.get('/:slug', async (req, res) => {
    const course = await Course.findOne({ slug: req.params.slug.toLowerCase(), isPublished: true });
    if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found');
    res.json({ course: publicOutline(course) });
  });

  return router;
}
