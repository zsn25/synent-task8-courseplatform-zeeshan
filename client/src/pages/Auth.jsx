// Auth screens: login, register, check-email, verify-email, forgot / reset password.
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { api, errorCode, errorMessage } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, Field, Spinner } from '../components/ui.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthCard({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:py-16">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-slate-600">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <p className="mt-6 text-center text-sm text-slate-600">{footer}</p>}
    </div>
  );
}

function SubmitButton({ busy, children }) {
  return (
    <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
      {busy && <Spinner className="h-4 w-4" />} {children}
    </button>
  );
}

/** Small form-state helper: values, field errors and a validate() step before submit. */
function useForm(initial, validate) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const bind = (name) => ({
    id: name,
    name,
    value: values[name],
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
    },
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });
  const check = () => {
    const found = validate(values);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) document.getElementById(first)?.focus();
    return !first;
  };
  return { values, errors, setErrors, bind, check };
}

/* ---------------- Login ---------------- */

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const form = useForm({ email: '', password: '' }, (v) => ({
    ...(!EMAIL_RE.test(v.email.trim()) && { email: 'Enter a valid email address' }),
    ...(!v.password && { password: 'Password is required' }),
  }));

  const next = params.get('next')?.startsWith('/') ? params.get('next') : '/courses';

  async function onSubmit(e) {
    e.preventDefault();
    if (!form.check()) return;
    setBusy(true);
    setUnverifiedEmail('');
    try {
      const user = await login(form.values.email.trim(), form.values.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(next, { replace: true });
    } catch (err) {
      if (errorCode(err) === 'EMAIL_NOT_VERIFIED') setUnverifiedEmail(form.values.email.trim());
      else toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Log in to continue learning."
      footer={<>New to LearnLoop? <Link to="/register" className="font-semibold text-brand-600 hover:underline">Create an account</Link></>}
    >
      {unverifiedEmail && (
        <div className="mb-4">
          <Alert tone="warning">
            Please verify your email first. <ResendLink email={unverifiedEmail} />
          </Alert>
        </div>
      )}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Email" id="email" error={form.errors.email}>
          <input className="input" type="email" autoComplete="email" {...form.bind('email')} />
        </Field>
        <Field label="Password" id="password" error={form.errors.password}>
          <input className="input" type="password" autoComplete="current-password" {...form.bind('password')} />
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-brand-600 hover:underline">Forgot password?</Link>
        </div>
        <SubmitButton busy={busy}>Log in</SubmitButton>
      </form>
      <DemoLogins />
    </AuthCard>
  );
}

function DemoLogins() {
  return (
    <details className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
      <summary className="cursor-pointer font-semibold text-ink">Just looking around? Use a demo account</summary>
      <p className="mt-2">The demo logins are listed in the project README. The demo admin can see the whole admin panel in read-only mode.</p>
    </details>
  );
}

/* ---------------- Register ---------------- */

export function Register() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const form = useForm({ name: '', email: '', password: '' }, (v) => ({
    ...(v.name.trim().length < 2 && { name: 'Name must be at least 2 characters' }),
    ...(!EMAIL_RE.test(v.email.trim()) && { email: 'Enter a valid email address' }),
    ...(v.password.length < 8 && { password: 'Password must be at least 8 characters' }),
  }));

  async function onSubmit(e) {
    e.preventDefault();
    if (!form.check()) return;
    setBusy(true);
    try {
      const email = form.values.email.trim();
      await api.post('/auth/register', { name: form.values.name.trim(), email, password: form.values.password });
      navigate('/check-email', { state: { email } });
    } catch (err) {
      if (errorCode(err) === 'EMAIL_TAKEN') form.setErrors({ email: errorMessage(err) });
      else toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Start learning in under a minute."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand-600 hover:underline">Log in</Link></>}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Full name" id="name" error={form.errors.name}>
          <input className="input" autoComplete="name" {...form.bind('name')} />
        </Field>
        <Field label="Email" id="email" error={form.errors.email}>
          <input className="input" type="email" autoComplete="email" {...form.bind('email')} />
        </Field>
        <Field label="Password" id="password" error={form.errors.password} hint="At least 8 characters">
          <input className="input" type="password" autoComplete="new-password" {...form.bind('password')} />
        </Field>
        <SubmitButton busy={busy}>Create account</SubmitButton>
      </form>
    </AuthCard>
  );
}

/* ---------------- Check email / resend ---------------- */

function ResendLink({ email }) {
  const [state, setState] = useState('idle');
  const resend = async () => {
    setState('sending');
    try {
      await api.post('/auth/resend-verification', { email });
      setState('sent');
      toast.success('Verification email sent again');
    } catch (err) {
      setState('idle');
      toast.error(errorMessage(err));
    }
  };
  if (state === 'sent') return <span className="font-semibold">Sent! Check your inbox.</span>;
  return (
    <button type="button" className="font-semibold underline" disabled={state === 'sending'} onClick={resend}>
      {state === 'sending' ? 'Sending…' : 'Resend verification email'}
    </button>
  );
}

export function CheckEmail() {
  const { state } = useLocation();
  const email = state?.email;
  return (
    <AuthCard title="Check your email 📬">
      <p className="text-slate-700">
        We sent a verification link to {email ? <strong>{email}</strong> : 'your email address'}. Click it to activate your account.
      </p>
      <div className="mt-4">
        <Alert tone="warning">Can't find it? Check your <strong>Spam</strong> or <strong>Promotions</strong> folder — new senders often land there.</Alert>
      </div>
      {email && <p className="mt-4 text-sm text-slate-600">Still nothing? <ResendLink email={email} /></p>}
      <Link to="/login" className="btn-secondary mt-6 w-full">Back to log in</Link>
    </AuthCard>
  );
}

/* ---------------- Verify email (link target) ---------------- */

export function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('');
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; // React StrictMode runs effects twice in dev; the token is single-use
    ran.current = true;
    api
      .post('/auth/verify-email', { token })
      .then(() => setStatus('done'))
      .catch((err) => {
        setStatus('error');
        setMessage(errorMessage(err));
      });
  }, [token]);

  return (
    <AuthCard title="Email verification">
      {status === 'verifying' && (
        <p className="flex items-center gap-2 text-slate-700"><Spinner className="h-4 w-4" /> Verifying your email…</p>
      )}
      {status === 'done' && (
        <>
          <Alert tone="success">Your email is verified. You can log in now.</Alert>
          <Link to="/login" className="btn-primary mt-6 w-full">Log in</Link>
        </>
      )}
      {status === 'error' && (
        <>
          <Alert tone="error">{message}</Alert>
          <p className="mt-4 text-sm text-slate-600">Links expire after 24 hours and work only once. Log in to request a new one.</p>
          <Link to="/login" className="btn-secondary mt-6 w-full">Go to log in</Link>
        </>
      )}
    </AuthCard>
  );
}

/* ---------------- Forgot / reset password ---------------- */

export function ForgotPassword() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const form = useForm({ email: '' }, (v) => (!EMAIL_RE.test(v.email.trim()) ? { email: 'Enter a valid email address' } : {}));

  async function onSubmit(e) {
    e.preventDefault();
    if (!form.check()) return;
    setBusy(true);
    try {
      await api.post('/auth/forgot-password', { email: form.values.email.trim() });
      setSent(true);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="We'll email you a link to set a new one."
      footer={<Link to="/login" className="font-semibold text-brand-600 hover:underline">Back to log in</Link>}
    >
      {sent ? (
        <Alert tone="success">If an account exists for that email, a reset link is on its way. It expires in 1 hour — check spam too.</Alert>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <Field label="Email" id="email" error={form.errors.email}>
            <input className="input" type="email" autoComplete="email" {...form.bind('email')} />
          </Field>
          <SubmitButton busy={busy}>Send reset link</SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const form = useForm({ password: '', confirm: '' }, (v) => ({
    ...(v.password.length < 8 && { password: 'Password must be at least 8 characters' }),
    ...(v.confirm !== v.password && { confirm: 'Passwords do not match' }),
  }));

  async function onSubmit(e) {
    e.preventDefault();
    if (!form.check()) return;
    setBusy(true);
    try {
      await api.post('/auth/reset-password', { token: params.get('token') ?? '', password: form.values.password });
      toast.success('Password updated. Log in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Set a new password">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="New password" id="password" error={form.errors.password} hint="At least 8 characters">
          <input className="input" type="password" autoComplete="new-password" {...form.bind('password')} />
        </Field>
        <Field label="Confirm password" id="confirm" error={form.errors.confirm}>
          <input className="input" type="password" autoComplete="new-password" {...form.bind('confirm')} />
        </Field>
        <SubmitButton busy={busy}>Update password</SubmitButton>
      </form>
    </AuthCard>
  );
}
