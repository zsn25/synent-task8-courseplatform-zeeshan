export const CATEGORIES = ['Web Development', 'Data Science', 'Design', 'Business', 'Programming'];
export const LEVELS = ['beginner', 'intermediate', 'advanced'];

/** 49900 paise → "₹499", 0 → "Free" */
export function formatINR(paise) {
  if (!paise) return 'Free';
  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

/** 4500 → "1h 15m", 420 → "7m", 45 → "45s" */
export function formatDuration(totalSec = 0) {
  const sec = Math.round(totalSec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h) return `${h}h${m ? ` ${m}m` : ''}`;
  if (m) return `${m}m`;
  return `${sec}s`;
}

export const capitalize = (s = '') => s.charAt(0).toUpperCase() + s.slice(1);

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
