import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { api, errorMessage } from '../../lib/api.js';
import { formatINR } from '../../lib/format.js';
import { Alert, EmptyState, Pagination, Skeleton } from '../../components/ui.jsx';

export default function AdminCourses() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api
      .get('/admin/courses', { params: { page, q } })
      .then((r) => setData(r.data))
      .catch((e) => setError(errorMessage(e)));
  }, [page, q]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function togglePublish(course) {
    try {
      await api.patch(`/admin/courses/${course._id}/publish`, { isPublished: !course.isPublished });
      toast.success(course.isPublished ? 'Course unpublished' : 'Course published');
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input className="input max-w-xs" type="search" placeholder="Search courses…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search courses" />
        <Link to="/admin/courses/new" className="btn-primary">+ New course</Link>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {!data && !error && <Skeleton className="h-64" />}
      {data?.items.length === 0 && <EmptyState icon="📚" title="No courses yet" action={<Link to="/admin/courses/new" className="btn-primary">Create your first course</Link>} />}

      {data?.items.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.03] text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Lessons</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.items.map((c) => (
                <tr key={c._id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{c.title}</p>
                    <p className="text-xs text-zinc-500">{c.category} · {c.level}</p>
                  </td>
                  <td className="px-4 py-3">{formatINR(c.price)}</td>
                  <td className="px-4 py-3">{c.lessonCount}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${c.isPublished ? 'bg-emerald-500/10 text-emerald-300' : 'bg-white/10 text-zinc-400'}`}>
                      {c.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button className="btn-ghost px-3 py-1.5" onClick={() => togglePublish(c)}>{c.isPublished ? 'Unpublish' : 'Publish'}</button>
                      <Link to={`/admin/courses/${c._id}`} className="btn-secondary px-3 py-1.5">Edit</Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={data.page} pages={data.pages} onChange={setPage} />}
    </div>
  );
}
