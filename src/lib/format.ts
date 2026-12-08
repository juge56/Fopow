/** Small text formatters shared across screens: "2h ago", 12,345, first names, event dates. */
export function timeAgo(ts: number, now = Date.now()) {
  const m = Math.max(0, Math.round((now - ts) / 60000));
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

export const thousands = (n: number) => Math.round(n).toLocaleString('en-US');
export const firstName = (name: string) => name.split(' ')[0];

export function eventDate(iso: string) {
  const d = new Date(iso + 'T12:00:00');
  return { month: d.toLocaleString('en-US', { month: 'short' }).toUpperCase(), day: d.getDate() };
}
