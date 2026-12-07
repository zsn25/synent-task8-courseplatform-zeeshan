// LearnLoop — idempotent seed: owner admin, read-only demo accounts and 6 sample courses.
//   npm run seed          → upsert users and courses
//   npm run seed:reset    → also wipe courses, enrollments and payments first
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { User } from './models/User.js';
import { Course } from './models/Course.js';
import { Enrollment } from './models/Enrollment.js';
import { Payment } from './models/Payment.js';

export const DEMO_USER_EMAIL = 'demo@learnloop.dev';
export const DEMO_ADMIN_EMAIL = 'demo-admin@learnloop.dev';

// Public sample clips from Cloudinary's demo account — used only when SAMPLE_VIDEO_URLS is empty.
const FALLBACK_VIDEOS = [
  'https://res.cloudinary.com/demo/video/upload/dog.mp4',
  'https://res.cloudinary.com/demo/video/upload/elephants.mp4',
];

// [title, minutes] — lesson durations are approximate labels for the sample clips.
const COURSES = [
  {
    title: 'Modern JavaScript from Zero',
    category: 'Web Development',
    level: 'beginner',
    price: 0,
    description:
      'Start coding with confidence. You will learn variables, functions, arrays and objects, then build small interactive pages using the DOM. Perfect if you have never written a line of code.',
    modules: [
      ['First steps', [['Why JavaScript?', 4], ['Your first script', 7], ['Variables and types', 9]]],
      ['Working with data', [['Arrays in practice', 8], ['Objects explained', 10]]],
      ['Talking to the page', [['Selecting elements', 6], ['Handling clicks and forms', 11]]],
    ],
  },
  {
    title: 'React Essentials: Build Real UIs',
    category: 'Web Development',
    level: 'intermediate',
    price: 69900,
    description:
      'Learn React the practical way: components, props, state and effects. Build a searchable product list and a multi-step form while learning patterns used in real teams.',
    modules: [
      ['Thinking in components', [['JSX without fear', 8], ['Props and composition', 9], ['Lists and keys', 7]]],
      ['State and effects', [['useState deep dive', 12], ['Fetching data with useEffect', 14]]],
      ['Shipping it', [['Forms that feel good', 10], ['Deploying your app', 6]]],
    ],
  },
  {
    title: 'Node.js APIs with Express',
    category: 'Programming',
    level: 'intermediate',
    price: 89900,
    description:
      'Design and build a REST API with Express and MongoDB. Covers routing, validation, authentication with JWT, error handling and testing — the backend skills behind every web app.',
    modules: [
      ['API foundations', [['How HTTP really works', 9], ['Your first Express route', 8]]],
      ['Data and validation', [['Modelling data in MongoDB', 13], ['Validating input', 9]]],
      ['Production habits', [['Auth with JWT cookies', 15], ['Testing your API', 12]]],
    ],
  },
  {
    title: 'Python for Data Analysis',
    category: 'Data Science',
    level: 'beginner',
    price: 49900,
    description:
      'Go from spreadsheets to Python. Clean messy data with pandas, answer questions with group-bys and visualise results with charts — using real-world style datasets.',
    modules: [
      ['Python crash course', [['Setting up notebooks', 6], ['Python basics for analysts', 12]]],
      ['pandas in practice', [['Loading and cleaning data', 14], ['Grouping and summarising', 11]]],
      ['Telling the story', [['Charts that make a point', 10], ['Mini project walkthrough', 15]]],
    ],
  },
  {
    title: 'UI Design Fundamentals',
    category: 'Design',
    level: 'beginner',
    price: 0,
    description:
      'Learn the principles that make interfaces feel clear: hierarchy, spacing, colour and typography. Redesign three common screens step by step.',
    modules: [
      ['Seeing like a designer', [['Visual hierarchy', 7], ['Spacing systems', 8]]],
      ['Colour and type', [['Choosing a palette', 9], ['Typography that reads well', 8]]],
      ['Redesign lab', [['Login screen makeover', 11], ['Dashboard cleanup', 12]]],
    ],
  },
  {
    title: 'Freelancing for Developers',
    category: 'Business',
    level: 'advanced',
    price: 29900,
    description:
      'Turn your skills into income. Find first clients, price your work, write proposals that win and manage projects without burning out.',
    modules: [
      ['Getting started', [['Picking a niche', 7], ['A portfolio that sells', 9]]],
      ['Winning work', [['Pricing with confidence', 10], ['Proposals that convert', 8]]],
      ['Running projects', [['Scoping and contracts', 9], ['Keeping clients happy', 7]]],
    ],
  },
];

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function requireEnv(env, key) {
  const value = env[key]?.trim();
  if (!value) throw new Error(`Seed needs ${key} in the environment (see server/.env.example)`);
  return value;
}

async function upsertUser({ email, name, password, role, isDemo }) {
  const passwordHash = await bcrypt.hash(password, 10);
  await User.updateOne(
    { email: email.toLowerCase() },
    { $set: { name, role, isDemo, isVerified: true, passwordHash }, $setOnInsert: { email: email.toLowerCase() } },
    { upsert: true }
  );
}

/** Lesson videos generated for each seeded lesson (see project video-tools); { [slug]: { [lessonTitle]: { url, publicId, durationSec } } } */
export function loadLessonVideos() {
  const file = new URL('./data/lesson-videos.json', import.meta.url);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}

export async function runSeed({ env = process.env, reset = false, log = () => {}, lessonVideos = {} } = {}) {
  const adminEmail = requireEnv(env, 'ADMIN_EMAIL');
  const adminPassword = requireEnv(env, 'ADMIN_PASSWORD');
  const demoPassword = requireEnv(env, 'DEMO_PASSWORD');
  const videos = (env.SAMPLE_VIDEO_URLS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const pool = videos.length ? videos : FALLBACK_VIDEOS;

  if (reset) {
    await Promise.all([Enrollment.deleteMany({}), Payment.deleteMany({}), Course.deleteMany({})]);
    log('Reset: removed courses, enrollments and payments');
  }

  await upsertUser({ email: adminEmail, name: 'LearnLoop Admin', password: adminPassword, role: 'admin', isDemo: false });
  await upsertUser({ email: DEMO_ADMIN_EMAIL, name: 'Demo Admin', password: demoPassword, role: 'admin', isDemo: true });
  await upsertUser({ email: DEMO_USER_EMAIL, name: 'Demo Learner', password: demoPassword, role: 'user', isDemo: true });
  log('Users ready: owner admin, demo admin (read-only), demo learner');

  let v = 0;
  let own = 0;
  for (const c of COURSES) {
    const videos = lessonVideos[slugify(c.title)] ?? {};
    const modules = c.modules.map(([title, lessons], i) => ({
      title,
      order: i,
      lessons: lessons.map(([lessonTitle, minutes], j) => {
        const video = videos[lessonTitle];
        if (video?.url) own++;
        return video?.url
          ? { title: lessonTitle, order: j, videoUrl: video.url, videoPublicId: video.publicId ?? '', durationSec: video.durationSec ?? minutes * 60 }
          : { title: lessonTitle, order: j, videoUrl: pool[v++ % pool.length], durationSec: minutes * 60 };
      }),
    }));
    await Course.updateOne(
      { slug: slugify(c.title) },
      {
        $set: { title: c.title, description: c.description, category: c.category, level: c.level, price: c.price, isPublished: true, modules },
        $setOnInsert: { slug: slugify(c.title), thumbnailUrl: '' },
      },
      { upsert: true }
    );
  }
  log(`Courses ready: ${COURSES.length} published — ${own} lessons with their own video, the rest use ${pool === FALLBACK_VIDEOS ? 'fallback' : 'your'} sample videos`);
}

// Run directly: node src/seed.js [--reset]
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const url = process.env.MONGO_URL;
  if (!url) {
    console.error('MONGO_URL is required');
    process.exit(1);
  }
  try {
    await mongoose.connect(url);
    await runSeed({ reset: process.argv.includes('--reset'), log: console.log, lessonVideos: loadLessonVideos() });
    console.log('Seed complete ✔');
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
