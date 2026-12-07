import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, errorMessage } from '../lib/api.js';
import { CourseThumb } from '../components/CourseCard.jsx';
import { Alert, EmptyState, Skeleton } from '../components/ui.jsx';

export function ProgressBar({ value, label = true }) {
  return (
    <div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label="Course progress">
        <div className={`h-full rounded-full transition-all ${value === 100 ? 'bg-emerald-500' : 'bg-brand-500'}`} style={{ width: `${value}%` }} />
      </div>
      {label && <p className="mt-1.5 text-xs font-medium text-slate-500">{value === 100 ? 'Completed 🎉' : `${value}% complete`}</p>}
    </div>
  );
}

export default function MyCourses() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/me/courses').then((res) => setItems(res.data.items)).catch((err) => setError(errorMessage(err)));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">My learning</h1>
      <p className="mt-1 text-slate-600">Pick up where you left off.</p>

      <div className="mt-8">
        {error && <Alert tone="error">{error}</Alert>}
        {!error && !items && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}
          </div>
        )}
        {items?.length === 0 && (
          <EmptyState icon="🎒" title="You haven't enrolled in any course yet" action={<Link to="/courses" className="btn-primary">Browse courses</Link>}>
            Free courses unlock instantly — a good place to start.
          </EmptyState>
        )}
        {items?.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((c) => (
              <article key={c._id} className="card flex flex-col overflow-hidden">
                <CourseThumb course={c} />
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <h2 className="font-bold">{c.title}</h2>
                  <p className="text-sm text-slate-500">{c.lessonCount} lessons</p>
                  <div className="mt-auto"><ProgressBar value={c.progress} /></div>
                  <Link
                    to={`/learn/${c.slug}${c.lastLessonId ? `?lesson=${c.lastLessonId}` : ''}`}
                    className={c.progress === 100 ? 'btn-secondary' : 'btn-primary'}
                  >
                    {c.progress === 0 ? 'Start course' : c.progress === 100 ? 'Review course' : 'Continue'}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
