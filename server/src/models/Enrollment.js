import mongoose from 'mongoose';

const enrollmentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    completedLessons: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    lastLessonId: { type: mongoose.Schema.Types.ObjectId, default: null },
    enrolledAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// One enrollment per user per course — the database enforces it even under races.
enrollmentSchema.index({ user: 1, course: 1 }, { unique: true });

export const Enrollment = mongoose.models.Enrollment ?? mongoose.model('Enrollment', enrollmentSchema);
