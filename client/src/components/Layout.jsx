import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { ServerWakeNotice } from './ui.jsx';

export function Logo({ className = '' }) {
  return (
    <Link to="/" className={`flex items-center gap-2.5 font-display text-lg font-bold tracking-tight ${className}`}>
      <img src="/favicon.svg" alt="" width="30" height="30" className="drop-shadow-[0_0_12px_rgba(255,90,31,0.55)]" />
      <span>
        Learn<span className="text-brand-400">Loop</span>
      </span>
    </Link>
  );
}

const pillLink = ({ isActive }) =>
  `rounded-full px-4 py-1.5 text-sm font-medium transition ${
    isActive ? 'bg-white/10 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]' : 'text-zinc-400 hover:text-white'
  }`;

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate('/');
  };

  const links = (
    <>
      <NavLink to="/" end className={pillLink}>Home</NavLink>
      <NavLink to="/courses" className={pillLink}>Courses</NavLink>
      {user && <NavLink to="/my-courses" className={pillLink}>My learning</NavLink>}
      {user?.role === 'admin' && <NavLink to="/admin" className={pillLink}>Admin</NavLink>}
    </>
  );

  return (
    <header className={`sticky top-0 z-40 transition-colors ${scrolled ? 'bg-ink/70 backdrop-blur-xl' : 'bg-transparent'}`}>
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Logo />
        <nav className="glass hidden items-center gap-1 rounded-full p-1 md:flex" aria-label="Main">{links}</nav>
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <span className="glass flex max-w-44 items-center gap-2 truncate rounded-full py-1 pl-1 pr-3 text-sm text-zinc-300" title={user.email}>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-xs font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                {user.name.split(' ')[0]}
              </span>
              <button className="btn-ghost" onClick={handleLogout}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">Log in</Link>
              <Link to="/register" className="btn-primary">Start learning →</Link>
            </>
          )}
        </div>
        <button
          className="glass grid h-10 w-10 place-items-center rounded-full md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      {open && (
        <div id="mobile-nav" className="mx-4 mb-3 rounded-2xl border border-white/10 bg-surface p-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">{links}</nav>
          <div className="mt-3 flex gap-2 border-t border-white/5 pt-3">
            {user ? (
              <button className="btn-secondary w-full" onClick={handleLogout}>Log out</button>
            ) : (
              <>
                <Link to="/login" className="btn-secondary flex-1">Log in</Link>
                <Link to="/register" className="btn-primary flex-1">Sign up</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-white/[0.06]">
      <div className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-80 max-w-3xl rounded-full bg-brand-500/10 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-zinc-400">
            Practical, project-based courses for people who want to build real things — and finally finish what they start.
          </p>
        </div>
        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">Learn</h3>
          <ul className="space-y-2 text-sm text-zinc-400">
            <li><Link className="hover:text-white" to="/courses">All courses</Link></li>
            <li><Link className="hover:text-white" to="/courses?price=free">Free courses</Link></li>
            <li><Link className="hover:text-white" to="/my-courses">My learning</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">Account</h3>
          <ul className="space-y-2 text-sm text-zinc-400">
            <li><Link className="hover:text-white" to="/register">Create account</Link></li>
            <li><Link className="hover:text-white" to="/login">Log in</Link></li>
            <li><Link className="hover:text-white" to="/forgot-password">Reset password</Link></li>
          </ul>
        </div>
      </div>
      <div className="relative border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-zinc-500 sm:flex-row">
          <span>© 2026 LearnLoop · Built by Zeeshan Anjum for the Synent Technologies internship</span>
          <span>Payments run in Razorpay test mode — no real money is charged.</span>
        </div>
      </div>
      <p className="pointer-events-none select-none text-center font-display text-[18vw] font-bold leading-[0.8] tracking-tighter text-white/[0.03]" aria-hidden="true">
        LEARNLOOP
      </p>
    </footer>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <ServerWakeNotice />
    </div>
  );
}
