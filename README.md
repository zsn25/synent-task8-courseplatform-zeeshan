# LearnLoop — Online Course Platform (Full Stack)

> **Synent Technologies Web Development Internship · Task 8 (Advanced level)**
> A full-stack platform where users register, verify their email, enroll in courses (free or paid through Razorpay test mode), watch video lessons and track progress. Admins manage courses, modules, lessons and video uploads.

| | Link |
|---|---|
| 🌐 **Live app** | https://synent-task8-courseplatform-zeeshan.vercel.app |
| ⚙️ **API** | https://learnloop-api-d9bx.onrender.com/api/health |

> The API runs on Render's free plan and sleeps when idle. **The first request can take up to ~50 seconds.** The app shows a "Waking up the server…" banner while that happens.

![LearnLoop home](screenshots/home.png)

## 🔑 Try it (demo accounts)

| Role | Email | Password |
|---|---|---|
| Learner | `demo@learnloop.dev` | `LearnLoop@Demo1` |
| Admin (read-only demo) | `demo-admin@learnloop.dev` | `LearnLoop@Demo1` |

- The **demo admin** can open the whole admin panel. Every write is blocked with "Demo mode — read-only", and other users' emails are masked.
- You can also **register your own account**. Verification emails come from Brevo and may land in **Spam/Promotions**.
- **Payments are in Razorpay _test mode_, so no real money is ever charged.** At checkout choose **Netbanking → any bank → Success**, or use a test card from [Razorpay's test card docs](https://razorpay.com/docs/payments/payments/test-card-details/).

## ✅ Task requirements → implementation

| Requirement (Synent PDF) | How it's done |
|---|---|
| React · Node.js (Express) · MongoDB · JWT · Razorpay (test) | React 19 + Vite, Express 5, MongoDB Atlas + Mongoose, JWT in an **httpOnly cookie**, Razorpay Orders API in test mode |
| Registration & login, JWT auth | `POST /api/auth/register`, `/login`, `/logout`, `/me`; bcrypt password hashes; login and register are rate-limited per client |
| Forgot password & email verification | One-time tokens (stored as SHA-256 hashes) emailed through Brevo; expiry 24h for verify and 1h for reset; single use |
| Dashboard: view, search & filter courses, course details | Catalog with text search, category / level / free-paid filters, sort and pagination (kept in the URL). Course page shows title, description, price and the module → lesson outline |
| Enrollment flow: select → Enroll Now → pay → added to dashboard | Server creates the order (price comes from the DB) → Razorpay Checkout → **server verifies the HMAC signature** → enrollment created → "My learning" |
| Learning: modules → lessons, video playback, mark complete, progress % | Learn page with a lesson sidebar, HTML5 video, mark complete / undo, auto "play next", progress bar. Progress stays correct even if an admin deletes lessons |
| Admin: add / edit / delete courses, modules & lessons, view users & enrollments | Admin dashboard (stats, revenue), course editor with **direct signed uploads to Cloudinary** (video + thumbnail), reorder modules/lessons, publish/unpublish, users and enrollments tables |
| Store enrollment & payment data | `Enrollment` (unique per user+course) and `Payment` (created / paid / failed) collections |
| Email notification on registration & enrollment | Verification, welcome, password-reset and enrollment-confirmation emails |

**Beyond the brief:**
- A **Razorpay webhook** (signature-verified) enrolls the user even if they close the tab after paying.
- Enrollment is idempotent, so double clicks and webhook races create exactly one enrollment.
- Lesson video URLs are **never sent** to users who aren't enrolled.
- **38 original narrated lesson videos** were generated for the seeded courses.
- A dark, animated, fully responsive UI.

## 🎬 Course content

All 6 seeded courses (web development, React, Node APIs, Python data analysis, UI design, freelancing) come with **38 original lessons**. Each one has its own narrated explainer video, built for this project: a branded slide, a voice-over and a code example where relevant.

![Lesson video](screenshots/lesson-video.png)

## 🖼 Screenshots

| Catalog | Course page |
|---|---|
| ![Catalog](screenshots/courses.png) | ![Course page](screenshots/course.png) |

## 🏗 Architecture

```
Browser ──► Vercel (React SPA)
              │  /api/*  rewrite (same origin → httpOnly cookie works)
              ▼
          Render (Express API) ──► MongoDB Atlas
              │        │  └──► Brevo (emails, HTTPS API)
              │        └─────► Razorpay (orders, signature checks, webhook)
              ▼
Browser ──► Cloudinary (signed direct upload & video delivery)
```

## 🛠 Tech stack

- **Frontend:** React 19, Vite, React Router 7, Tailwind CSS 4, axios, react-hot-toast
- **Backend:** Node.js, Express 5, Mongoose 8, zod, jsonwebtoken, bcryptjs, helmet, express-rate-limit
- **Services:** MongoDB Atlas, Razorpay (test mode), Cloudinary, Brevo
- **Tests:** Vitest + Supertest + mongodb-memory-server (70 API tests), Node test runner (client)
- **Hosting:** Vercel (client) + Render (API)

## 📁 Structure

```
client/          React app (pages, components, lib/api.js, vercel.json)
server/
  src/
    routes/      auth, courses, enroll, webhooks, learn, admin/*
    models/      User, Course (modules → lessons), Enrollment, Payment
    services/    mailer (Brevo/SMTP), payments (Razorpay), media (Cloudinary), enrollment
    middleware/  auth (requireAuth / requireAdmin / blockDemoWrites), error
    seed.js      demo accounts + 6 courses + lesson videos
  tests/         API tests
render.yaml      Render blueprint
```

## ▶️ Run locally

```bash
git clone https://github.com/zsn25/synent-task8-courseplatform-zeeshan.git
cd synent-task8-courseplatform-zeeshan

# API — zero setup: in-memory MongoDB + seed data, emails printed to the console
cd server && npm install && npm run dev:memory      # http://localhost:5000

# Web app (new terminal)
cd client && npm install && npm run dev             # http://localhost:5173
```

To use real services, copy `server/.env.example` to `server/.env`, fill in the keys, then run `npm run seed` and `npm run dev`.

## 🧪 Tests

```bash
cd server && npm test     # 70 API tests: auth, catalog, admin, payments & webhook, progress, seed, mailer
cd client && npm test     # vercel rewrites + checkout retry flow
```

## 🔐 Environment variables (server)

| Variable | Purpose |
|---|---|
| `MONGO_URL` | MongoDB Atlas connection string |
| `JWT_SECRET` | Signs session tokens |
| `CLIENT_URL` | Public site URL (email links, CORS) |
| `BREVO_API_KEY`, `MAIL_FROM` | Transactional emails |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Test-mode payments |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Video and thumbnail uploads |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_PASSWORD` | Seed accounts |

Secrets live only in `.env` (git-ignored) and in the Render dashboard.

## 👤 Author

**Zeeshan Anjum**: built for the Synent Technologies Web Development Internship.

`#internship #webdevelopment #learning #technology`
