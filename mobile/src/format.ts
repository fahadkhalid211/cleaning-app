import type { Job } from './types';

export function timeRange(startMin: number, durationMin: number) {
  const t = (m: number) => {
    const h = Math.floor(m / 60) % 24;
    const mm = String(m % 60).padStart(2, '0');
    return `${((h + 11) % 12) + 1}:${mm} ${h < 12 ? 'am' : 'pm'}`;
  };
  return `${t(startMin)} – ${t(startMin + durationMin)}`;
}

export function dateLong(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export const address = (j: Pick<Job, 'street' | 'city' | 'postcode'>) => [j.street, j.city, j.postcode].filter(Boolean).join(', ');

export const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmed',
  on_the_way: 'On the way',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

/** The line printed on every photo and shown over the camera. */
export function stampLines(name: string, email: string, ref: string, addr: string, when: Date) {
  const stamp = when.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  return [`${name} · ${email}`, `${ref} · ${addr}`, stamp];
}
