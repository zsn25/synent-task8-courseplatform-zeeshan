import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, errorMessage } from '../../lib/api.js';
import { formatINR } from '../../lib/format.js';
import { Alert, Skeleton } from '../../components/ui.jsx';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/stats').then((r) => setStats(r.data)).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Alert tone="error">{error}</Alert>;

  const cards = stats && [
    ['Revenue (test mode)', formatINR(stats.revenue) === 'Free' ? '₹0' : formatINR(stats.revenue), 'From paid enrollments', '/admin/enrollments'],
    ['Enrollments', stats.enrollments, 'Free + paid', '/admin/enrollments'],
    ['Users', stats.users, `${stats.verifiedUsers} verified`, '/admin/users'],
    ['Courses', stats.courses, `${stats.publishedCourses} published`, '/admin/courses'],
  ];

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards
          ? cards.map(([label, value, sub, to]) => (
              <Link key={label} to={to} className="card p-5 transition hover:-translate-y-0.5 hover:shadow-md">
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <p className="mt-2 text-3xl font-extrabold">{value}</p>
                <p className="mt-1 text-xs text-slate-500">{sub}</p>
              </Link>
            ))
          : [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-bold">Create a new course</h2>
          <p className="text-sm text-slate-600">Add details, then modules, lessons and videos. Publish when it's ready.</p>
        </div>
        <Link to="/admin/courses/new" className="btn-primary">+ New course</Link>
      </div>
    </div>
  );
}
