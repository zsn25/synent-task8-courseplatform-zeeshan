import mongoose from 'mongoose';

export const CATEGORIES = ['Web Development', 'Data Science', 'Design', 'Business', 'Programming'];
export const LEVELS = ['beginner', 'intermediate', 'advanced'];

const lessonSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 140 },
  order: { type: Number, default: 0 },
  videoUrl: { type: String, default: '' },
  videoPublicId: { type: String, default: '' },
  durationSec: { type: Number, default: 0, min: 0 },
});

const moduleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 140 },
  order: { type: Number, default: 0 },
  lessons: { type: [lessonSchema], default: [] },
});

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: String, enum: CATEGORIES, required: true },
    level: { type: String, enum: LEVELS, required: true },
    price: { type: Number, required: true, min: 0 }, // paise; 0 = free
    thumbnailUrl: { type: String, default: '' },
    isPublished: { type: Boolean, default: false },
    modules: { type: [moduleSchema], default: [] },
  },
  { timestamps: true }
);

courseSchema.index({ isPublished: 1, createdAt: -1 });

/** All lesson ids of the course, as strings. */
courseSchema.methods.lessonIds = function lessonIds() {
  return this.modules.flatMap((m) => m.lessons.map((l) => l._id.toString()));
};

export const Course = mongoose.models.Course ?? mongoose.model('Course', courseSchema);

/** Aggregation stages that add lessonCount / totalDurationSec and drop the heavy modules array. */
export const cardStages = [
  {
    $addFields: {
      lessonCount: { $sum: { $map: { input: '$modules', as: 'm', in: { $size: '$$m.lessons' } } } },
      totalDurationSec: { $sum: { $map: { input: '$modules', as: 'm', in: { $sum: '$$m.lessons.durationSec' } } } },
    },
  },
  { $project: { modules: 0, __v: 0 } },
];

/** Outline for the public course page: titles and durations only, never video URLs. */
export function publicOutline(course) {
  return {
    _id: course._id,
    title: course.title,
    slug: course.slug,
    description: course.description,
    category: course.category,
    level: course.level,
    price: course.price,
    thumbnailUrl: course.thumbnailUrl,
    updatedAt: course.updatedAt,
    modules: course.modules.map((m) => ({
      _id: m._id,
      title: m.title,
      lessons: m.lessons.map((l) => ({ _id: l._id, title: l.title, durationSec: l.durationSec })),
    })),
    lessonCount: course.modules.reduce((n, m) => n + m.lessons.length, 0),
    totalDurationSec: course.modules.reduce((n, m) => n + m.lessons.reduce((s, l) => s + l.durationSec, 0), 0),
  };
}
