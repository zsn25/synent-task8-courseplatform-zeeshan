import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { ServerWakeNotice } from './ui.jsx';

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
      <img src="/favicon.svg" alt="" width="30" height="30" />
      LearnLoop
    </Link>
  );
}

const navClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:text-ink'}`;

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);
  const handleLogout = async () => {
    close();
    await logout();
    navigate('/');
  };

  const links = (
    <>
      <NavLink to="/courses" className={navClass} onClick={close}>Courses</NavLink>
      {user && <NavLink to="/my-courses" className={navClass} onClick={close}>My learning</NavLink>}
      {user?.role === 'admin' && <NavLink to="/admin" className={navClass} onClick={close}>Admin</NavLink>}
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">{links}</nav>
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <span className="max-w-40 truncate text-sm text-slate-600" title={user.email}>Hi, {user.name.split(' ')[0]}</span>
              <button className="btn-ghost" onClick={handleLogout}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">Log in</Link>
              <Link to="/register" className="btn-primary">Sign up free</Link>
            </>
          )}
        </div>
        <button
          className="btn-ghost md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      {open && (
        <div id="mobile-nav" className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">{links}</nav>
          <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
            {user ? (
              <button className="btn-secondary w-full" onClick={handleLogout}>Log out</button>
            ) : (
              <>
                <Link to="/login" className="btn-secondary flex-1" onClick={close}>Log in</Link>
                <Link to="/register" className="btn-primary flex-1" onClick={close}>Sign up</Link>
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
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-slate-500 sm:flex-row">
        <span>© 2026 LearnLoop · Built by Zeeshan Anjum for the Synent Technologies internship</span>
        <span>Payments run in Razorpay test mode — no real money is charged.</span>
      </div>
    </footer>
  );
}

export default function Layout() {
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
