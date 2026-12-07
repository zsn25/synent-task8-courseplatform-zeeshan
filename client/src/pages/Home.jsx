import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api.js';
import { CourseCard, CourseCardSkeleton } from '../components/CourseCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const FEATURES = [
  ['🎬', 'Video lessons', 'Short, focused lessons organised into modules you can finish in one sitting.'],
  ['📈', 'Track progress', 'Mark lessons complete and always pick up exactly where you left off.'],
  ['🔒', 'Secure checkout', 'Enroll with Razorpay. Free courses unlock instantly.'],
];

export default function Home() {
  const { user } = useAuth();
  const [courses, setCourses] = useState(null);

  useEffect(() => {
    api.get('/courses').then((res) => setCourses(res.data.items.slice(0, 3))).catch(() => setCourses([]));
  }, []);

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 to-slate-50">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:py-24 lg:grid-cols-2">
          <div>
            <span className="badge bg-white text-brand-700 shadow-sm">New courses every month</span>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Learn skills that <span className="text-brand-500">actually ship.</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg text-slate-600">
              Practical courses in web development, data, design and more. Watch, practise and track your progress — one lesson at a time.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/courses" className="btn-primary px-6 py-3 text-base">Browse courses</Link>
              {!user && <Link to="/register" className="btn-secondary px-6 py-3 text-base">Create free account</Link>}
            </div>
          </div>
          <div className="relative hidden lg:block" aria-hidden="true">
            <div className="absolute -inset-6 rounded-[2rem] bg-brand-200/40 blur-2xl" />
            <div className="card relative space-y-4 p-6">
              <div className="flex items-center justify-between">
                <span className="font-bold">React Essentials</span>
                <span className="badge bg-emerald-50 text-emerald-700">62% complete</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full w-[62%] rounded-full bg-brand-500" /></div>
              {['JSX without fear', 'Props and composition', 'useState deep dive', 'Fetching data with useEffect'].map((t, i) => (
                <div key={t} className="flex items-center gap-3 rounded-lg border border-slate-100 p-3 text-sm">
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-xs ${i < 3 ? 'bg-brand-500 text-white' : 'border border-slate-300'}`}>{i < 3 ? '✓' : ''}</span>
                  {t}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:grid-cols-3">
        {FEATURES.map(([icon, title, text]) => (
          <div key={title} className="card p-6">
            <div className="text-3xl" aria-hidden="true">{icon}</div>
            <h2 className="mt-3 font-bold">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className="text-2xl font-extrabold tracking-tight">Latest courses</h2>
          <Link to="/courses" className="text-sm font-semibold text-brand-600 hover:underline">View all →</Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses ? courses.map((c) => <CourseCard key={c._id} course={c} />) : Array.from({ length: 3 }, (_, i) => <CourseCardSkeleton key={i} />)}
        </div>
      </section>
    </>
  );
}
