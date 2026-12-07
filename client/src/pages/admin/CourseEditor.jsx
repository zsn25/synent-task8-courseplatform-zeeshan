// Admin course editor: details, thumbnail, modules, lessons, video uploads and ordering.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { api, errorMessage } from '../../lib/api.js';
import { uploadToCloudinary } from '../../lib/upload.js';
import { CATEGORIES, LEVELS, capitalize, formatDuration } from '../../lib/format.js';
import { Alert, BackLink, Field, PageLoader, Spinner } from '../../components/ui.jsx';
import { CourseThumb } from '../../components/CourseCard.jsx';

const EMPTY = { title: '', description: '', category: CATEGORIES[0], level: LEVELS[0], priceRupees: '0', thumbnailUrl: '' };

const toForm = (c) => ({
  title: c.title,
  description: c.description,
  category: c.category,
  level: c.level,
  priceRupees: String(c.price / 100),
  thumbnailUrl: c.thumbnailUrl ?? '',
});

/** Builds the reorder payload after moving one item up or down. */
function moved(list, index, dir) {
  const next = [...list];
  const target = index + dir;
  if (target < 0 || target >= next.length) return null;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export default function CourseEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;
  const [course, setCourse] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [thumbProgress, setThumbProgress] = useState(null);

  useEffect(() => {
    if (isNew) {
      setCourse(null);
      setForm(EMPTY);
      return;
    }
    api
      .get(`/admin/courses/${id}`)
      .then((r) => {
        setCourse(r.data.course);
        setForm(toForm(r.data.course));
      })
      .catch((e) => setLoadError(errorMessage(e)));
  }, [id, isNew]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  /** Runs a course-changing API call and refreshes local state from the response. */
  async function mutate(request, success) {
    try {
      const { data } = await request();
      if (data.course) setCourse(data.course);
      if (success) toast.success(success);
      return data;
    } catch (e) {
      toast.error(errorMessage(e));
      return null;
    }
  }

  function validate() {
    const er = {};
    if (form.title.trim().length < 3) er.title = 'Title must be at least 3 characters';
    if (form.description.trim().length < 10) er.description = 'Description must be at least 10 characters';
    const price = Number(form.priceRupees);
    if (!Number.isFinite(price) || price < 0 || price > 100000) er.priceRupees = 'Enter a price between ₹0 and ₹1,00,000';
    setErrors(er);
    return Object.keys(er).length === 0;
  }

  async function saveDetails(e) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const body = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      level: form.level,
      price: Math.round(Number(form.priceRupees) * 100),
      thumbnailUrl: form.thumbnailUrl,
    };
    const data = await mutate(() => (isNew ? api.post('/admin/courses', body) : api.put(`/admin/courses/${id}`, body)), isNew ? 'Course created — now add modules and lessons' : 'Changes saved');
    setSaving(false);
    if (data && isNew) navigate(`/admin/courses/${data.course._id}`, { replace: true });
  }

  async function uploadThumb(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setThumbProgress(0);
      const res = await uploadToCloudinary(file, 'image', setThumbProgress);
      setForm((f) => ({ ...f, thumbnailUrl: res.url }));
      toast.success('Thumbnail uploaded — click Save to keep it');
    } catch (err) {
      toast.error(err.response ? errorMessage(err) : err.message);
    } finally {
      setThumbProgress(null);
    }
  }

  async function deleteCourse() {
    if (!window.confirm(`Delete "${course.title}" permanently? This cannot be undone.`)) return;
    try {
      await api.delete(`/admin/courses/${id}`);
      toast.success('Course deleted');
      navigate('/admin/courses');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const reorder = (modules) =>
    mutate(() => api.patch(`/admin/courses/${id}/reorder`, { modules: modules.map((m) => ({ id: m._id, lessons: m.lessons.map((l) => l._id) })) }));

  if (loadError) return <Alert tone="error">{loadError}</Alert>;
  if (!isNew && !course) return <PageLoader />;

  return (
    <div className="space-y-8">
      <BackLink to="/admin/courses">All courses</BackLink>

      {/* ---------- details ---------- */}
      <form onSubmit={saveDetails} noValidate className="card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{isNew ? 'New course' : 'Course details'}</h2>
          {course && (
            <div className="flex flex-wrap gap-2">
              <span className={`badge ${course.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{course.isPublished ? 'Published' : 'Draft'}</span>
              {course.isPublished && <Link to={`/courses/${course.slug}`} className="text-sm font-semibold text-brand-600 hover:underline">View page ↗</Link>}
            </div>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <Field label="Title" id="title" error={errors.title}>
              <input id="title" className="input" value={form.title} onChange={set('title')} aria-invalid={Boolean(errors.title)} />
            </Field>
            <Field label="Description" id="description" error={errors.description}>
              <textarea id="description" className="input min-h-32" value={form.description} onChange={set('description')} aria-invalid={Boolean(errors.description)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Category" id="category">
                <select id="category" className="input" value={form.category} onChange={set('category')}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Level" id="level">
                <select id="level" className="input" value={form.level} onChange={set('level')}>
                  {LEVELS.map((l) => <option key={l} value={l}>{capitalize(l)}</option>)}
                </select>
              </Field>
              <Field label="Price (₹)" id="priceRupees" error={errors.priceRupees} hint="0 = free course">
                <input id="priceRupees" className="input" type="number" min="0" step="1" value={form.priceRupees} onChange={set('priceRupees')} aria-invalid={Boolean(errors.priceRupees)} />
              </Field>
            </div>
          </div>
          <div>
            <span className="label">Thumbnail</span>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <CourseThumb course={{ ...form, title: form.title || 'Course title' }} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <label className="btn-secondary cursor-pointer px-3 py-1.5">
                {thumbProgress !== null ? `Uploading ${thumbProgress}%` : 'Upload image'}
                <input type="file" accept="image/*" className="sr-only" onChange={uploadThumb} disabled={thumbProgress !== null} />
              </label>
              {form.thumbnailUrl && <button type="button" className="btn-ghost px-3 py-1.5" onClick={() => setForm((f) => ({ ...f, thumbnailUrl: '' }))}>Remove</button>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-5">
          <div className="flex gap-2">
            {course && (
              <button type="button" className="btn-secondary" onClick={() => mutate(() => api.patch(`/admin/courses/${id}/publish`, { isPublished: !course.isPublished }), course.isPublished ? 'Unpublished' : 'Published')}>
                {course.isPublished ? 'Unpublish' : 'Publish'}
              </button>
            )}
            {course && <button type="button" className="btn-danger" onClick={deleteCourse}>Delete</button>}
          </div>
          <button type="submit" className="btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />}{isNew ? 'Create course' : 'Save details'}</button>
        </div>
      </form>

      {/* ---------- curriculum ---------- */}
      {course && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Curriculum</h2>
              <p className="text-sm text-slate-600">{course.modules.length} modules · {course.modules.reduce((n, m) => n + m.lessons.length, 0)} lessons</p>
            </div>
          </div>

          {course.modules.map((m, mi) => (
            <ModuleCard
              key={m._id}
              courseId={id}
              module={m}
              index={mi}
              total={course.modules.length}
              mutate={mutate}
              onMove={(dir) => {
                const next = moved(course.modules, mi, dir);
                if (next) reorder(next);
              }}
              onMoveLesson={(li, dir) => {
                const lessons = moved(m.lessons, li, dir);
                if (lessons) reorder(course.modules.map((x) => (x._id === m._id ? { ...x, lessons } : x)));
              }}
            />
          ))}

          <AddModule onAdd={(title) => mutate(() => api.post(`/admin/courses/${id}/modules`, { title }), 'Module added')} />
        </section>
      )}
    </div>
  );
}

function AddModule({ onAdd }) {
  const [title, setTitle] = useState('');
  return (
    <form
      className="card flex flex-wrap gap-2 border-dashed p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim()) return;
        if (await onAdd(title.trim())) setTitle('');
      }}
    >
      <label htmlFor="new-module" className="sr-only">New module title</label>
      <input id="new-module" className="input flex-1" placeholder="New module title, e.g. “Getting started”" value={title} onChange={(e) => setTitle(e.target.value)} />
      <button className="btn-primary" disabled={!title.trim()}>+ Add module</button>
    </form>
  );
}

function ModuleCard({ courseId, module: m, index, total, mutate, onMove, onMoveLesson }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(m.title);
  const base = `/admin/courses/${courseId}/modules/${m._id}`;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
        {editing ? (
          <form
            className="flex flex-1 gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await mutate(() => api.put(base, { title: title.trim() }), 'Module renamed')) setEditing(false);
            }}
          >
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Module title" autoFocus />
            <button className="btn-primary px-3">Save</button>
            <button type="button" className="btn-ghost px-3" onClick={() => { setEditing(false); setTitle(m.title); }}>Cancel</button>
          </form>
        ) : (
          <h3 className="font-bold"><span className="mr-2 text-slate-400">{index + 1}.</span>{m.title}</h3>
        )}
        {!editing && (
          <div className="flex gap-1">
            <IconBtn label="Move module up" disabled={index === 0} onClick={() => onMove(-1)}>↑</IconBtn>
            <IconBtn label="Move module down" disabled={index === total - 1} onClick={() => onMove(1)}>↓</IconBtn>
            <IconBtn label="Rename module" onClick={() => setEditing(true)}>✎</IconBtn>
            <IconBtn
              label="Delete module"
              danger
              onClick={() => window.confirm(`Delete module "${m.title}" and its ${m.lessons.length} lessons?`) && mutate(() => api.delete(base), 'Module deleted')}
            >
              🗑
            </IconBtn>
          </div>
        )}
      </div>

      <ul className="divide-y divide-slate-100">
        {m.lessons.map((l, li) => (
          <LessonRow key={l._id} lesson={l} base={`${base}/lessons/${l._id}`} mutate={mutate} first={li === 0} last={li === m.lessons.length - 1} onMove={(dir) => onMoveLesson(li, dir)} />
        ))}
        {m.lessons.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">No lessons yet.</li>}
      </ul>
      <LessonForm submitLabel="+ Add lesson" onSubmit={(body) => mutate(() => api.post(`${base}/lessons`, body), 'Lesson added')} />
    </div>
  );
}

function LessonRow({ lesson: l, base, mutate, first, last, onMove }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li className="bg-brand-50/40">
        <LessonForm
          initial={l}
          submitLabel="Save lesson"
          onCancel={() => setEditing(false)}
          onSubmit={async (body) => {
            const ok = await mutate(() => api.put(base, body), 'Lesson updated');
            if (ok) setEditing(false);
            return ok;
          }}
        />
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
      <div className="min-w-0">
        <p className="font-medium">{l.title}</p>
        <p className="text-xs text-slate-500">
          {l.videoUrl ? <span className="text-emerald-600">● Video ready</span> : <span className="text-amber-600">● No video</span>} · {formatDuration(l.durationSec)}
        </p>
      </div>
      <div className="flex gap-1">
        <IconBtn label="Move lesson up" disabled={first} onClick={() => onMove(-1)}>↑</IconBtn>
        <IconBtn label="Move lesson down" disabled={last} onClick={() => onMove(1)}>↓</IconBtn>
        <IconBtn label="Edit lesson" onClick={() => setEditing(true)}>✎</IconBtn>
        <IconBtn label="Delete lesson" danger onClick={() => window.confirm(`Delete lesson "${l.title}"?`) && mutate(() => api.delete(base), 'Lesson deleted')}>🗑</IconBtn>
      </div>
    </li>
  );
}

function LessonForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [video, setVideo] = useState({ url: initial?.videoUrl ?? '', publicId: initial?.videoPublicId ?? '', durationSec: initial?.durationSec ?? 0 });
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setProgress(0);
      const res = await uploadToCloudinary(file, 'video', setProgress);
      setVideo(res);
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
      toast.success('Video uploaded');
    } catch (err) {
      toast.error(err.response ? errorMessage(err) : err.message);
    } finally {
      setProgress(null);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!title.trim()) return toast.error('Lesson title is required');
    setBusy(true);
    const ok = await onSubmit({ title: title.trim(), videoUrl: video.url, videoPublicId: video.publicId, durationSec: video.durationSec });
    setBusy(false);
    if (ok && !initial) {
      setTitle('');
      setVideo({ url: '', publicId: '', durationSec: 0 });
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 border-t border-slate-100 p-4">
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor={`lesson-title-${initial?._id ?? 'new'}`}>Lesson title</label>
        <input id={`lesson-title-${initial?._id ?? 'new'}`} className="input min-w-48 flex-1" placeholder="Lesson title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <label className="btn-secondary cursor-pointer">
          {progress !== null ? `Uploading ${progress}%` : video.url ? 'Replace video' : 'Upload video'}
          <input type="file" accept="video/*" className="sr-only" onChange={pick} disabled={progress !== null} />
        </label>
        <button className="btn-primary" disabled={busy || progress !== null}>{busy && <Spinner className="h-4 w-4" />}{submitLabel}</button>
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
      {progress !== null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Video upload progress">
          <div className="h-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
      {video.url && progress === null && <p className="truncate text-xs text-emerald-700">✓ Video attached ({formatDuration(video.durationSec)})</p>}
    </form>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled} className={`grid h-8 w-8 place-items-center rounded-md text-sm transition disabled:opacity-30 ${danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-600 hover:bg-slate-200'}`}>
      {children}
    </button>
  );
}
