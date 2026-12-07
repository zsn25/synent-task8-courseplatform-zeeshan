import { Link } from 'react-router';
import { capitalize, formatDuration } from '../lib/format.js';
import { Price, Skeleton } from './ui.jsx';

const GRADIENTS = {
  'Web Development': 'from-indigo-500 to-sky-400',
  'Data Science': 'from-emerald-500 to-teal-400',
  Design: 'from-pink-500 to-orange-400',
  Business: 'from-amber-500 to-yellow-400',
  Programming: 'from-violet-600 to-fuchsia-500',
};

const ICONS = { 'Web Development': '🌐', 'Data Science': '📊', Design: '🎨', Business: '💼', Programming: '⌨️' };

/** Uses the uploaded thumbnail, or a branded gradient tile when there is none. */
export function CourseThumb({ course, className = '' }) {
  if (course.thumbnailUrl) {
    return <img src={course.thumbnailUrl} alt="" className={`aspect-video w-full object-cover ${className}`} loading="lazy" />;
  }
  return (
    <div className={`relative flex aspect-video w-full items-end overflow-hidden bg-gradient-to-br p-4 ${GRADIENTS[course.category] ?? GRADIENTS.Programming} ${className}`} aria-hidden="true">
      <span className="absolute -right-3 -top-4 text-8xl opacity-25">{ICONS[course.category] ?? '📘'}</span>
      <span className="line-clamp-2 text-lg font-extrabold leading-tight text-white drop-shadow">{course.title}</span>
    </div>
  );
}

export function LevelBadge({ level }) {
  const tone = { beginner: 'bg-emerald-50 text-emerald-700', intermediate: 'bg-amber-50 text-amber-700', advanced: 'bg-rose-50 text-rose-700' }[level];
  return <span className={`badge ${tone}`}>{capitalize(level)}</span>;
}

export function CourseCard({ course }) {
  return (
    <Link to={`/courses/${course.slug}`} className="card group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-lg">
      <CourseThumb course={course} className="transition group-hover:scale-[1.02]" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-brand-600">{course.category}</span>
          <LevelBadge level={course.level} />
        </div>
        <h3 className="line-clamp-2 font-bold text-ink group-hover:text-brand-600">{course.title}</h3>
        <p className="line-clamp-2 text-sm text-slate-600">{course.description}</p>
        <div className="mt-auto flex items-center justify-between pt-3 text-sm">
          <span className="text-slate-500">
            {course.lessonCount} lessons · {formatDuration(course.totalDurationSec)}
          </span>
          <Price paise={course.price} className={`font-bold ${course.price ? 'text-ink' : 'text-emerald-600'}`} />
        </div>
      </div>
    </Link>
  );
}

export function CourseCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <Skeleton className="aspect-video w-full rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}
