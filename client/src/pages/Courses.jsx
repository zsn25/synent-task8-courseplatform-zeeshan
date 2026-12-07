// Course catalog with search, filters, sort and pagination — all kept in the URL.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api, errorMessage } from '../lib/api.js';
import { CATEGORIES, LEVELS, capitalize } from '../lib/format.js';
import { CourseCard, CourseCardSkeleton } from '../components/CourseCard.jsx';
import { Alert, EmptyState, Pagination } from '../components/ui.jsx';

const FILTER_KEYS = ['q', 'category', 'level', 'price', 'sort', 'page'];

export default function Courses() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const query = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? '']));
  const queryString = params.toString();

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  // Debounced search box → URL
  useEffect(() => {
    const t = setTimeout(() => {
      if (search.trim() !== (params.get('q') ?? '')) update({ q: search.trim() });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError('');
    api
      .get(`/courses?${queryString}`)
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [queryString]);

  const hasFilters = FILTER_KEYS.some((k) => k !== 'sort' && k !== 'page' && query[k]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="mb-8">
        <span className="eyebrow">Catalog</span>
        <h1 className="mt-4 text-4xl font-bold text-white sm:text-5xl">Explore courses</h1>
        <p className="mt-1 text-zinc-400">Practical, project-based courses. Learn at your own pace.</p>
      </header>

      <div className="card mb-8 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <label className="sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Search courses</span>
          <input className="input" type="search" placeholder="Search courses…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <Select label="Category" value={query.category} onChange={(v) => update({ category: v })} options={[['', 'All categories'], ...CATEGORIES.map((c) => [c, c])]} />
        <Select label="Level" value={query.level} onChange={(v) => update({ level: v })} options={[['', 'All levels'], ...LEVELS.map((l) => [l, capitalize(l)])]} />
        <Select label="Price" value={query.price} onChange={(v) => update({ price: v })} options={[['', 'Any price'], ['free', 'Free'], ['paid', 'Paid']]} />
        <Select label="Sort" value={query.sort} onChange={(v) => update({ sort: v })} options={[['', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low']]} />
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!error && !data && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <CourseCardSkeleton key={i} />)}
        </div>
      )}

      {data && data.items.length === 0 && (
        <EmptyState
          icon="🔎"
          title="No courses match your filters"
          action={hasFilters && <button className="btn-secondary" onClick={() => { setSearch(''); setParams({}); }}>Clear filters</button>}
        >
          Try a different search term or remove a filter.
        </EmptyState>
      )}

      {data && data.items.length > 0 && (
        <>
          <p className="mb-4 text-sm text-zinc-500" aria-live="polite">{data.total} course{data.total === 1 ? '' : 's'} found</p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((c) => <CourseCard key={c._id} course={c} />)}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={(p) => { update({ page: String(p) }); window.scrollTo({ top: 0 }); }} />
        </>
      )}
    </div>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
}
