// LearnLoop — simple branded HTML emails. User-provided values are escaped.

const escape = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function layout({ title, body, cta }) {
  const button = cta
    ? `<p style="margin:28px 0"><a href="${escape(cta.href)}" style="background:#6d5dfc;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">${escape(cta.label)}</a></p>
       <p style="font-size:13px;color:#6b7280">Or paste this link into your browser:<br><span style="word-break:break-all">${escape(cta.href)}</span></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f4f5fb;font-family:Segoe UI,Arial,sans-serif;color:#111827">
  <div style="max-width:520px;margin:32px auto;background:#fff;border-radius:14px;padding:32px;border:1px solid #e5e7eb">
    <div style="font-weight:800;font-size:20px;color:#6d5dfc;margin-bottom:18px">LearnLoop</div>
    <h1 style="font-size:20px;margin:0 0 12px">${escape(title)}</h1>
    ${body}
    ${button}
    <p style="font-size:12px;color:#9ca3af;margin-top:28px">You received this email because of activity on your LearnLoop account.</p>
  </div></body></html>`;
}

export const templates = {
  verify: ({ name, link }) => ({
    subject: 'Verify your LearnLoop email',
    html: layout({
      title: `Welcome, ${name}!`,
      body: '<p>Please confirm your email address to activate your account. This link expires in 24 hours.</p>',
      cta: { href: link, label: 'Verify email' },
    }),
  }),

  welcome: ({ name, link }) => ({
    subject: 'Your LearnLoop account is ready',
    html: layout({
      title: `You're all set, ${name}`,
      body: '<p>Your email is verified. Browse the catalog and start learning today.</p>',
      cta: { href: link, label: 'Browse courses' },
    }),
  }),

  reset: ({ name, link }) => ({
    subject: 'Reset your LearnLoop password',
    html: layout({
      title: `Password reset for ${name}`,
      body: "<p>We received a request to reset your password. This link expires in 1 hour. If you didn't ask for this, you can ignore this email.</p>",
      cta: { href: link, label: 'Reset password' },
    }),
  }),

  enrolled: ({ name, link, courseTitle, amount }) => ({
    subject: `You're enrolled in ${courseTitle}`,
    html: layout({
      title: `Enrollment confirmed 🎉`,
      body: `<p>Hi ${escape(name)}, you now have full access to <strong>${escape(courseTitle)}</strong>.</p>
             <p>Amount paid: <strong>${escape(amount)}</strong></p>`,
      cta: { href: link, label: 'Start learning' },
    }),
  }),
};
