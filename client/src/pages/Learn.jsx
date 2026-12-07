// Learning page: module/lesson sidebar, video player, mark complete, progress.
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { api, errorCode, errorMessage } from '../lib/api.js';
import { formatDuration } from '../lib/format.js';
import { Alert, EmptyState, PageLoader, Spinner } from '../components/ui.jsx';
import { ProgressBar } from './MyCourses.jsx';

export default function Learn() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    api
      .get(`/learn/${slug}`)
      .then((res) => setData(res.data))
      .catch((err) => setError({ code: errorCode(err), message: errorMessage(err) }));
  }, [slug]);

  const lessons = useMemo(
    () => data?.course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title }))) ?? [],
    [data]
  );

  const requestedId = params.get('lesson');
  const current = lessons.find((l) => l._id === requestedId) ?? lessons.find((l) => l._id === data?.lastLessonId) ?? lessons[0];
  const index = current ? lessons.indexOf(current) : -1;
  const next = lessons[index + 1];
  const prev = lessons[index - 1];
  const completed = new Set(data?.completedLessons ?? []);
  const isDone = current && completed.has(current._id);

  useEffect(() => {
    setEnded(false);
  }, [current?._id]);

  const go = (lesson) => {
    setParams({ lesson: lesson._id }, { replace: false });
    setDrawer(false);
    window.scrollTo({ top: 0 });
  };

  async function toggleComplete(lesson = current, value = !completed.has(lesson._id)) {
    if (!data.enrolled) return toast('Admins preview courses without tracking progress.');
    setSaving(true);
    try {
      const res = await api.post(`/learn/${slug}/lessons/${lesson._id}/complete`, { completed: value });
      setData((d) => ({ ...d, ...res.data }));
      if (value && res.data.progress === 100) toast.success('Course complete — amazing work! 🎉');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function onVideoEnded() {
    setEnded(true);
    if (data.enrolled && !completed.has(current._id)) await toggleComplete(current, true);
  }

  if (error?.code === 'NOT_ENROLLED') {
    return (
      <div className="px-4 py-16">
        <EmptyState icon="🔒" title="Enroll to start learning" action={<Link to={`/courses/${slug}`} className="btn-primary">View course</Link>}>
          {error.message}
        </EmptyState>
      </div>
    );
  }
  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><Alert tone="error">{error.message}</Alert></div>;
  if (!data) return <PageLoader />;
  if (!current) {
    return (
      <div className="px-4 py-16">
        <EmptyState icon="🛠️" title="Lessons are on the way">This course doesn't have any lessons yet.</EmptyState>
      </div>
    );
  }

  const sidebar = (
    <nav aria-label="Course lessons" className="space-y-5">
      {data.course.modules.map((m, mi) => (
        <div key={m._id}>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">
            {mi + 1}. {m.title}
          </h3>
          <ul className="space-y-1">
            {m.lessons.map((l) => {
              const active = l._id === current._id;
              const done = completed.has(l._id);
              return (
                <li key={l._id}>
                  <button
                    onClick={() => go(l)}
                    aria-current={active ? 'true' : undefined}
                    className={`flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${active ? 'bg-brand-500/10 font-semibold text-brand-300' : 'hover:bg-white/10'}`}
                  >
                    <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] ${done ? 'bg-emerald-500 text-white' : 'border border-white/15'}`} aria-hidden="true">
                      {done ? '✓' : ''}
                    </span>
                    <span className="flex-1">{l.title}</span>
                    <span className="shrink-0 text-xs text-zinc-500">{formatDuration(l.durationSec)}</span>
                    <span className="sr-only">{done ? '(completed)' : ''}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link to="/my-courses" className="text-sm font-medium text-zinc-500 hover:text-brand-400">← My learning</Link>
          <h1 className="truncate text-xl font-extrabold sm:text-2xl">{data.course.title}</h1>
        </div>
        <div className="w-full sm:w-64">
          {data.enrolled ? <ProgressBar value={data.progress} /> : <span className="badge bg-amber-500/10 text-amber-300">Admin preview</span>}
        </div>
      </div>

      <button className="btn-secondary mb-4 w-full lg:hidden" onClick={() => setDrawer((d) => !d)} aria-expanded={drawer} aria-controls="lesson-drawer">
        {drawer ? 'Hide lessons' : `Lessons (${index + 1}/${lessons.length})`}
      </button>
      {drawer && <div id="lesson-drawer" className="card mb-4 max-h-[60vh] overflow-y-auto p-4 lg:hidden">{sidebar}</div>}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <div className="overflow-hidden rounded-2xl bg-black shadow-lg">
            {current.videoUrl ? (
              <video key={current._id} src={current.videoUrl} controls playsInline preload="metadata" className="aspect-video w-full" onEnded={onVideoEnded}>
                Your browser does not support HTML5 video.
              </video>
            ) : (
              <div className="grid aspect-video place-items-center text-zinc-600">Video coming soon</div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm text-zinc-500">Lesson {index + 1} of {lessons.length} · {current.moduleTitle}</p>
              <h2 className="text-2xl font-bold">{current.title}</h2>
            </div>
            <button className={isDone ? 'btn-secondary' : 'btn-primary'} onClick={() => toggleComplete()} disabled={saving} aria-pressed={Boolean(isDone)}>
              {saving && <Spinner className="h-4 w-4" />}
              {isDone ? '✓ Completed — undo' : 'Mark as complete'}
            </button>
          </div>

          {ended && next && (
            <div className="mt-5"><Alert tone="success">Nice! Up next: <strong>{next.title}</strong> <button className="ml-2 font-semibold underline" onClick={() => go(next)}>Play next →</button></Alert></div>
          )}

          <div className="mt-6 flex justify-between gap-3 border-t border-white/10 pt-5">
            <button className="btn-secondary" disabled={!prev} onClick={() => go(prev)}>← Previous</button>
            <button className="btn-secondary" disabled={!next} onClick={() => go(next)}>Next →</button>
          </div>
        </div>

        <aside className="card hidden max-h-[calc(100vh-8rem)] overflow-y-auto p-4 lg:sticky lg:top-24 lg:block">{sidebar}</aside>
      </div>
    </div>
  );
}
