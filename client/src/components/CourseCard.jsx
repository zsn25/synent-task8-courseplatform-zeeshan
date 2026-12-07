import { Link } from 'react-router';
import { capitalize, formatDuration } from '../lib/format.js';
import { Price, Skeleton } from './ui.jsx';

// Per-category glow colour for the generated course art.
const GLOW = {
  'Web Development': 'rgba(56,189,248,0.55)',
  'Data Science': 'rgba(52,211,153,0.5)',
  Design: 'rgba(244,114,182,0.5)',
  Business: 'rgba(251,191,36,0.5)',
  Programming: 'rgba(255,90,31,0.6)',
};

const ICONS = { 'Web Development': '</>', 'Data Science': '∑', Design: '◐', Business: '₹', Programming: '{ }' };

/** Uses the uploaded thumbnail, or generated dark "course art" with a category glow. */
export function CourseThumb({ course, className = '' }) {
  if (course.thumbnailUrl) {
    return <img src={course.thumbnailUrl} alt="" className={`aspect-video w-full object-cover ${className}`} loading="lazy" />;
  }
  const glow = GLOW[course.category] ?? GLOW.Programming;
  return (
    <div className={`relative flex aspect-video w-full items-end overflow-hidden bg-[#0a0a0c] p-5 ${className}`} aria-hidden="true">
      <div className="bg-grid absolute inset-0 opacity-70" />
      <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full blur-3xl" style={{ background: glow }} />
      <span className="absolute inset-0 grid place-items-center font-display text-6xl font-bold text-white/80 drop-shadow-[0_0_25px_rgba(255,255,255,0.25)]">
        {ICONS[course.category] ?? '✦'}
      </span>
      <span className="relative rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-300 backdrop-blur">
        {course.category}
      </span>
    </div>
  );
}

export function LevelBadge({ level }) {
  const tone = { beginner: 'bg-emerald-500/10 text-emerald-300', intermediate: 'bg-amber-500/10 text-amber-300', advanced: 'bg-rose-500/10 text-rose-300' }[level];
  return <span className={`badge ${tone}`}>{capitalize(level)}</span>;
}

export function CourseCard({ course }) {
  return (
    <Link to={`/courses/${course.slug}`} className="card group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-brand-500/40 hover:shadow-[0_20px_60px_-20px_rgba(255,90,31,0.45)]">
      <div className="overflow-hidden"><CourseThumb course={course} className="transition duration-500 group-hover:scale-[1.04]" /></div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <LevelBadge level={course.level} />
        </div>
        <h3 className="line-clamp-2 text-lg font-semibold text-white transition group-hover:text-brand-300">{course.title}</h3>
        <p className="line-clamp-2 text-sm text-zinc-400">{course.description}</p>
        <div className="mt-auto flex items-center justify-between pt-3 text-sm">
          <span className="text-zinc-500">
            {course.lessonCount} lessons · {formatDuration(course.totalDurationSec)}
          </span>
          <Price paise={course.price} className={`font-bold ${course.price ? 'text-white' : 'text-emerald-400'}`} />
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
