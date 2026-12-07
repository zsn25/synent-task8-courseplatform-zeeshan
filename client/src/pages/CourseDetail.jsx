// Course page: outline + enroll (free, or Razorpay test-mode checkout).
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { api, errorCode, errorMessage } from '../lib/api.js';
import { openCheckout } from '../lib/razorpay.js';
import { formatDuration, formatINR, formatDate } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CourseThumb, LevelBadge } from '../components/CourseCard.jsx';
import { Alert, BackLink, EmptyState, PageLoader, Spinner } from '../components/ui.jsx';

export default function CourseDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [enrolled, setEnrolled] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCourse(null);
    setError('');
    api
      .get(`/courses/${slug}`)
      .then((res) => setCourse(res.data.course))
      .catch((err) => setError(err.response?.status === 404 ? 'not_found' : errorMessage(err)));
  }, [slug]);

  useEffect(() => {
    if (!user) return setEnrolled(false);
    api
      .get('/me/courses')
      .then((res) => setEnrolled(res.data.items.some((c) => c.slug === slug)))
      .catch(() => {});
  }, [user, slug]);

  async function enroll() {
    if (!user) return navigate(`/login?next=/courses/${slug}`);
    setBusy(true);
    let orderId;
    try {
      const { data } = await api.post(`/enroll/${course._id}/order`);
      if (data.enrolled) {
        toast.success("You're enrolled! Let's start learning.");
        return navigate(`/learn/${slug}`);
      }
      orderId = data.orderId;
      const result = await openCheckout({
        ...data,
        title: course.title,
        user,
        onFailedAttempt: (reason) => toast.error(`${reason}. You can try again in the payment window.`),
      });
      await api.post('/enroll/verify', result);
      toast.success('Payment successful — welcome to the course!');
      navigate(`/learn/${slug}`);
    } catch (err) {
      if (err?.dismissed) {
        api.post('/enroll/failed', { orderId, reason: err.lastFailure ?? 'dismissed' }).catch(() => {});
        toast.error(err.lastFailure ? `Payment failed: ${err.lastFailure}` : 'Payment cancelled. You have not been charged.');
      } else if (errorCode(err) === 'ALREADY_ENROLLED') {
        navigate(`/learn/${slug}`);
      } else {
        toast.error(err instanceof Error && !err.response ? err.message : errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  if (error === 'not_found') {
    return (
      <div className="px-4 py-16">
        <EmptyState icon="🧭" title="Course not found" action={<Link to="/courses" className="btn-primary">Browse courses</Link>}>
          It may have been removed or the link is wrong.
        </EmptyState>
      </div>
    );
  }
  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><Alert tone="error">{error}</Alert></div>;
  if (!course) return <PageLoader />;

  const cta = enrolled ? (
    <Link to={`/learn/${slug}`} className="btn-primary w-full py-3">Continue learning →</Link>
  ) : (
    <button className="btn-primary w-full py-3" onClick={enroll} disabled={busy}>
      {busy && <Spinner className="h-4 w-4" />}
      {!user ? 'Log in to enroll' : course.price ? `Enroll for ${formatINR(course.price)}` : 'Enroll for free'}
    </button>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <BackLink to="/courses">All courses</BackLink>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-brand-600">{course.category}</span>
            <LevelBadge level={course.level} />
          </div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{course.title}</h1>
          <p className="mt-4 whitespace-pre-line text-lg text-slate-700">{course.description}</p>
          <p className="mt-4 text-sm text-slate-500">
            {course.modules.length} modules · {course.lessonCount} lessons · {formatDuration(course.totalDurationSec)} total · Updated {formatDate(course.updatedAt)}
          </p>

          <h2 className="mt-10 text-xl font-bold">Course content</h2>
          <div className="mt-4 space-y-3">
            {course.modules.map((m, i) => (
              <details key={m._id} className="card group overflow-hidden" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-semibold">
                  <span>
                    <span className="mr-2 text-slate-400">{String(i + 1).padStart(2, '0')}</span>
                    {m.title}
                  </span>
                  <span className="shrink-0 text-sm font-normal text-slate-500">{m.lessons.length} lessons</span>
                </summary>
                <ul className="border-t border-slate-100">
                  {m.lessons.map((l) => (
                    <li key={l._id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <span className="flex items-center gap-2"><span aria-hidden="true">▶</span>{l.title}</span>
                      <span className="text-slate-500">{formatDuration(l.durationSec)}</span>
                    </li>
                  ))}
                  {m.lessons.length === 0 && <li className="px-5 py-3 text-sm text-slate-500">Lessons coming soon</li>}
                </ul>
              </details>
            ))}
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <CourseThumb course={course} />
            <div className="space-y-4 p-5">
              <div className={`text-3xl font-extrabold ${course.price ? '' : 'text-emerald-600'}`}>{formatINR(course.price)}</div>
              {cta}
              <ul className="space-y-2 text-sm text-slate-600">
                <li>✓ {course.lessonCount} video lessons</li>
                <li>✓ Track your progress lesson by lesson</li>
                <li>✓ Lifetime access after enrolling</li>
              </ul>
              {course.price > 0 && !enrolled && (
                <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                  Payments run in <strong>Razorpay test mode</strong> — use a Razorpay test card. No real money is charged.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
