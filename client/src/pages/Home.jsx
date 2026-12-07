import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api.js';
import { CourseCard, CourseCardSkeleton } from '../components/CourseCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const TOPICS = ['JavaScript', 'React', 'Node.js', 'Express', 'MongoDB', 'Python', 'pandas', 'UI Design', 'Figma basics', 'REST APIs', 'Git', 'Freelancing', 'Tailwind CSS', 'Data Analysis'];

const STATS = [
  ['35+', 'Video lessons'],
  ['6', 'Hands-on courses'],
  ['2', 'Free to start'],
  ['100%', 'Learn at your pace'],
];

const STEPS = [
  ['01', 'Pick a course', 'Browse by category or level, preview the full curriculum, and start free or enroll in seconds.'],
  ['02', 'Learn by doing', 'Short focused videos, organised into modules. Mark lessons complete as you go.'],
  ['03', 'Track progress', 'Your progress is saved on every device. Pick up exactly where you left off.'],
];

const REVIEWS = [
  ['Ananya', 'Final-year B.Tech', 'The lessons are short enough to finish between classes. I actually completed a course for once.'],
  ['Rohit', 'Junior developer', 'The Node API course explained auth with cookies better than anything I watched on YouTube.'],
  ['Simran', 'Career switcher', 'Loved the progress tracking — seeing the bar fill up kept me going every evening.'],
  ['Kabir', 'Freelancer', 'Pricing and proposals module paid for itself with my very next client.'],
  ['Meera', 'Design student', 'UI Design Fundamentals made spacing and hierarchy finally click for me.'],
  ['Arjun', 'Data enthusiast', 'pandas group-bys went from scary to my favourite tool in one weekend.'],
];

function Eyebrow({ children }) {
  return <span className="eyebrow">{children}</span>;
}

function SectionHead({ eyebrow, title, sub }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-5 text-3xl font-bold text-white sm:text-4xl">{title}</h2>
      {sub && <p className="mt-3 text-zinc-400">{sub}</p>}
    </div>
  );
}

function Marquee({ items, reverse = false, render }) {
  return (
    <div className="mask-x flex overflow-hidden">
      <div className={`flex w-max shrink-0 gap-4 pr-4 ${reverse ? 'animate-marquee-reverse' : 'animate-marquee'} hover:[animation-play-state:paused]`}>
        {[...items, ...items].map((item, i) => (
          <div key={i} aria-hidden={i >= items.length}>{render(item)}</div>
        ))}
      </div>
    </div>
  );
}

function HeroPreview() {
  const lessons = ['JSX without fear', 'Props and composition', 'useState deep dive', 'Fetching data with useEffect'];
  return (
    <div className="relative mx-auto mt-16 max-w-4xl animate-fade-up [animation-delay:300ms]" aria-hidden="true">
      <div className="absolute -inset-x-10 -inset-y-6 rounded-[3rem] bg-brand-500/20 blur-3xl" />
      <div className="card relative grid overflow-hidden md:grid-cols-[1.4fr_1fr]">
        <div className="relative aspect-video bg-gradient-to-br from-zinc-900 via-[#1a0f0a] to-zinc-950 p-6">
          <div className="bg-grid absolute inset-0 opacity-60" />
          <div className="relative flex h-full flex-col justify-between">
            <span className="eyebrow w-fit">Now playing</span>
            <div>
              <p className="font-display text-2xl font-bold text-white sm:text-3xl">useState deep dive</p>
              <p className="mt-1 text-sm text-zinc-400">React Essentials · Module 2</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-500 text-white shadow-[0_0_30px_rgba(255,90,31,0.7)]">▶</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-brand-300 to-brand-500" />
              </div>
              <span className="text-xs text-zinc-400">8:12</span>
            </div>
          </div>
        </div>
        <div className="space-y-2 border-t border-white/[0.06] p-5 md:border-l md:border-t-0">
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="font-semibold text-white">Your progress</span>
            <span className="text-brand-300">62%</span>
          </div>
          {lessons.map((t, i) => (
            <div key={t} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm ${i === 2 ? 'border-brand-500/40 bg-brand-500/10 text-white' : 'border-white/[0.06] text-zinc-400'}`}>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] ${i < 2 ? 'bg-emerald-500 text-black' : i === 2 ? 'bg-brand-500 text-white' : 'border border-white/20'}`}>
                {i < 2 ? '✓' : i === 2 ? '▶' : ''}
              </span>
              {t}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const { user } = useAuth();
  const [courses, setCourses] = useState(null);

  useEffect(() => {
    api.get('/courses').then((res) => setCourses(res.data.items.slice(0, 6))).catch(() => setCourses([]));
  }, []);

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="relative -mt-18 overflow-hidden pt-36 pb-20">
        <div className="bg-grid absolute inset-0" aria-hidden="true" />
        <div className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,90,31,0.28),transparent)]" aria-hidden="true" />
        <div className="relative mx-auto max-w-5xl px-4 text-center">
          <div className="animate-fade-up">
            <Eyebrow>Learn · Build · Ship</Eyebrow>
          </div>
          <h1 className="mt-6 animate-fade-up text-[2.6rem] font-bold leading-[1.05] text-white [animation-delay:100ms] sm:text-6xl lg:text-7xl">
            Learn the skills that{' '}
            <span className="relative whitespace-nowrap">
              <span className="text-gradient">actually ship.</span>
              <span className="absolute -inset-x-2 -inset-y-1 -z-10 border border-brand-500/40 bg-brand-500/[0.07]" aria-hidden="true" />
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl animate-fade-up text-lg text-zinc-400 [animation-delay:200ms]">
            Project-based courses in web development, data, design and freelancing. Short lessons, real progress tracking, and a
            path from “I’m learning” to “I built this”.
          </p>
          <div className="mt-9 flex animate-fade-up flex-wrap items-center justify-center gap-3 [animation-delay:250ms]">
            <Link to="/courses" className="btn-primary px-7 py-3 text-base">Explore courses →</Link>
            {!user && <Link to="/register" className="btn-secondary px-7 py-3 text-base">Create free account</Link>}
          </div>
          <div className="mt-8 flex animate-fade-up items-center justify-center gap-3 text-sm text-zinc-400 [animation-delay:300ms]">
            <div className="flex -space-x-2" aria-hidden="true">
              {['#ff9f70', '#ff7a45', '#e8440d', '#c0350a'].map((c) => (
                <span key={c} className="h-7 w-7 rounded-full border-2 border-ink" style={{ background: c }} />
              ))}
            </div>
            <span>
              <strong className="text-brand-300">2 free courses</strong> — start in under a minute
            </span>
          </div>
          <HeroPreview />
        </div>
      </section>

      {/* ---------- Stats ---------- */}
      <section className="mx-auto max-w-6xl px-4">
        <div className="card grid grid-cols-2 divide-white/[0.06] overflow-hidden md:grid-cols-4 md:divide-x">
          {STATS.map(([value, label]) => (
            <div key={label} className="p-6 text-center">
              <p className="font-display text-4xl font-bold text-gradient">{value}</p>
              <p className="mt-1 text-sm text-zinc-400">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Topics marquee ---------- */}
      <section className="py-16" aria-label="Topics you can learn">
        <p className="mb-6 text-center text-xs font-medium uppercase tracking-[0.25em] text-zinc-500">Topics you'll master</p>
        <Marquee
          items={TOPICS}
          render={(t) => (
            <span className="glass whitespace-nowrap rounded-full px-5 py-2 font-display text-sm text-zinc-300">
              <span className="mr-2 text-brand-400">✦</span>
              {t}
            </span>
          )}
        />
      </section>

      {/* ---------- Courses ---------- */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <SectionHead eyebrow="Courses" title="Pick a path. Start today." sub="Every course comes with a full curriculum preview, so you know exactly what you'll learn." />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses ? courses.map((c) => <CourseCard key={c._id} course={c} />) : Array.from({ length: 3 }, (_, i) => <CourseCardSkeleton key={i} />)}
        </div>
        <div className="mt-10 text-center">
          <Link to="/courses" className="btn-secondary">View all courses →</Link>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <SectionHead eyebrow="How it works" title="From zero to shipped in three steps" />
        <div className="grid gap-5 md:grid-cols-3">
          {STEPS.map(([n, title, text]) => (
            <div key={n} className="card group relative overflow-hidden p-7 transition hover:border-brand-500/30">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand-500/0 blur-2xl transition group-hover:bg-brand-500/20" aria-hidden="true" />
              <span className="font-display text-5xl font-bold text-white/10 transition group-hover:text-brand-500/40">{n}</span>
              <h3 className="mt-4 text-xl font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm text-zinc-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Reviews ---------- */}
      <section className="py-16" aria-label="What learners say">
        <SectionHead eyebrow="Learners" title="Built for people who finish what they start" />
        <Marquee
          items={REVIEWS}
          reverse
          render={([name, role, text]) => (
            <figure className="card w-80 p-5">
              <div className="mb-3 text-sm text-brand-400" aria-label="5 out of 5 stars">★★★★★</div>
              <blockquote className="text-sm text-zinc-300">“{text}”</blockquote>
              <figcaption className="mt-4 flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-bold text-white">{name[0]}</span>
                <span>
                  <span className="block text-sm font-semibold text-white">{name}</span>
                  <span className="block text-xs text-zinc-500">{role}</span>
                </span>
              </figcaption>
            </figure>
          )}
        />
        <p className="mt-4 text-center text-xs text-zinc-600">Sample testimonials for this demo project.</p>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="relative overflow-hidden rounded-3xl border border-brand-500/30 bg-gradient-to-br from-[#1c0d06] via-surface to-surface p-10 text-center sm:p-16">
          <div className="bg-grid absolute inset-0 opacity-50" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-32 left-1/2 h-72 w-[600px] -translate-x-1/2 rounded-full bg-brand-500/30 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <h2 className="text-3xl font-bold text-white sm:text-5xl">Your next skill is one lesson away.</h2>
            <p className="mx-auto mt-4 max-w-xl text-zinc-400">Start with a free course today. No card needed.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to={user ? '/courses' : '/register'} className="btn-primary px-7 py-3 text-base">
                {user ? 'Browse courses →' : 'Start learning free →'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
