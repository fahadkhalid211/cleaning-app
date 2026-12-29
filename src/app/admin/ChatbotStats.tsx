'use client';

import { useEffect, useState } from 'react';
import type { ApiError } from '@/lib/api';
import { Alert, Card, Spinner } from '@/components/ui';

interface Figures {
  chats: number;
  booked: number;
  bookings: number;
  satisfied: number;
  notSatisfied: number;
}
type Periods = Record<'week' | 'month' | 'all', Figures>;

const PERIODS = [
  { id: 'week', label: 'Last 7 days' },
  { id: 'month', label: 'Last 30 days' },
  { id: 'all', label: 'All time' },
] as const;

export function ChatbotStats({ call }: { call: <T>(url: string) => Promise<T> }) {
  const [data, setData] = useState<Periods | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    call<Periods>('/api/admin/chat-stats').then(setData, (e: ApiError) => setError(e.message));
  }, [call]);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <Spinner />;
  const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–');

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Chatbot</h1>
      {PERIODS.map(({ id, label }) => {
        const f = data[id];
        const rated = f.satisfied + f.notSatisfied;
        const tiles = [
          { label: 'People who chatted', value: f.chats, sub: 'conversations' },
          { label: 'Booked in chat', value: f.booked, sub: `${percent(f.booked, f.chats)} of chats, ${f.bookings} booking${f.bookings === 1 ? '' : 's'}` },
          { label: 'Satisfied', value: f.satisfied, sub: `${percent(f.satisfied, rated)} of those who rated` },
          { label: 'Not satisfied', value: f.notSatisfied, sub: `${percent(f.notSatisfied, rated)} of those who rated` },
          { label: 'Did not rate', value: f.chats - rated, sub: 'no thumbs up or down' },
        ];
        return (
          <section key={id} aria-label={label}>
            <h2 className="mb-3 text-xl font-semibold">{label}</h2>
            <ul className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {tiles.map((t) => (
                <li key={t.label}>
                  <Card className="h-full p-5">
                    <p className="text-muted">{t.label}</p>
                    <p className="mt-1 text-3xl font-semibold tabular-nums">{t.value}</p>
                    <p className="mt-1 text-sm text-muted">{t.sub}</p>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
