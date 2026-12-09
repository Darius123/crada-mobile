/* Number formatting shared by terminal screens. */
export const pct = (p: number, d?: number) => (p * 100).toFixed(d ?? (p < 0.1 && p > 0 ? 1 : 0)) + '%';
export const cents = (p: number) => Math.round(p * 100) + '¢';
export const usd = (n: number, d = 0) =>
  (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const usdK = (n: number) => {
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  return a >= 1e12 ? `${s}$${(a / 1e12).toFixed(2)}T`
    : a >= 1e9 ? `${s}$${(a / 1e9).toFixed(2)}B`
    : a >= 1e6 ? `${s}$${(a / 1e6).toFixed(2)}M`
    : a >= 1e3 ? `${s}$${(a / 1e3).toFixed(1)}K`
    : `${s}$${a.toFixed(0)}`;
};
export const pts = (e: number) => (e >= 0 ? '+' : '−') + Math.abs(e * 100).toFixed(1);
export const signed = (n: number, d = 1) => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(d);
export const daysUntil = (t: number) => Math.max(0, Math.round((t - Date.now() / 1000) / 86400));
export const shortDate = (t: number) => new Date(t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
/** A close date: adds the year once it isn't this year ("Nov 8" for 2028 reads as next month). */
export const closeDate = (t: number) => {
  const d = new Date(t * 1000);
  return d.getFullYear() === new Date().getFullYear() ? shortDate(t) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
export const ago = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() / 1000 - t) / 60));
  return m < 60 ? `${m}m ago` : m < 2880 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};
