import { useEffect, useState } from 'react';
import { api, errorMessage } from '../../lib/api.js';
import { formatDate, formatINR } from '../../lib/format.js';
import { Alert, EmptyState, Pagination, Skeleton } from '../../components/ui.jsx';

function usePaged(url) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setData(null);
    api.get(url, { params: { page } }).then((r) => setData(r.data)).catch((e) => setError(errorMessage(e)));
  }, [url, page]);
  return { data, error, page, setPage };
}

function Table({ head, children }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>{head.map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

export function AdminUsers() {
  const { data, error, setPage } = usePaged('/admin/users');
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <Skeleton className="h-64" />;
  if (data.items.length === 0) return <EmptyState icon="👥" title="No users yet" />;
  return (
    <>
      <p className="mb-3 text-sm text-slate-500">{data.total} users</p>
      <Table head={['Name', 'Email', 'Role', 'Verified', 'Enrollments', 'Joined']}>
        {data.items.map((u) => (
          <tr key={u._id}>
            <td className="px-4 py-3 font-semibold">{u.name}{u.isDemo && <span className="badge ml-2 bg-amber-50 text-amber-700">demo</span>}</td>
            <td className="px-4 py-3 text-slate-600">{u.email}</td>
            <td className="px-4 py-3 capitalize">{u.role}</td>
            <td className="px-4 py-3">{u.isVerified ? <span className="text-emerald-600">✓ Yes</span> : <span className="text-slate-400">No</span>}</td>
            <td className="px-4 py-3">{u.enrollmentCount}</td>
            <td className="px-4 py-3 text-slate-600">{formatDate(u.createdAt)}</td>
          </tr>
        ))}
      </Table>
      <Pagination page={data.page} pages={data.pages} onChange={setPage} />
    </>
  );
}

export function AdminEnrollments() {
  const { data, error, setPage } = usePaged('/admin/enrollments');
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <Skeleton className="h-64" />;
  if (data.items.length === 0) return <EmptyState icon="🧾" title="No enrollments yet" />;
  return (
    <>
      <p className="mb-3 text-sm text-slate-500">{data.total} enrollments</p>
      <Table head={['Student', 'Course', 'Amount', 'Payment ID', 'Date']}>
        {data.items.map((e) => (
          <tr key={e._id}>
            <td className="px-4 py-3">
              <p className="font-semibold">{e.user?.name ?? 'Deleted user'}</p>
              <p className="text-xs text-slate-500">{e.user?.email}</p>
            </td>
            <td className="px-4 py-3">{e.course?.title ?? 'Deleted course'}</td>
            <td className="px-4 py-3">{formatINR(e.amount)}</td>
            <td className="px-4 py-3 font-mono text-xs text-slate-600">{e.paymentId ?? '—'}</td>
            <td className="px-4 py-3 text-slate-600">{formatDate(e.enrolledAt)}</td>
          </tr>
        ))}
      </Table>
      <Pagination page={data.page} pages={data.pages} onChange={setPage} />
    </>
  );
}
