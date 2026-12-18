'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formatDateLong } from '@/lib/dates';
import type { CleanerReviews } from '@/lib/types';
import { Alert, Spinner } from '@/components/ui';
import { Stars } from './Stars';

/** A cleaner's average rating and reviews. Used on their own dashboard and in admin. */
export function CleanerReviewList({ endpoint, request = api }: { endpoint: string; request?: <T>(url: string) => Promise<T> }) {
  const [data, setData] = useState<CleanerReviews | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    request<CleanerReviews>(endpoint).then(setData, (e: Error) => setError(e.message));
  }, [endpoint, request]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <Spinner label="Loading reviews…" />;
  if (data.count === 0) return <p className="text-muted">No reviews yet. Customers can leave one after a clean is finished.</p>;

  return (
    <>
      <p className="flex flex-wrap items-center gap-3">
        <span className="font-display text-4xl font-semibold">{(data.average ?? 0).toFixed(1)}</span>
        <Stars rating={data.average ?? 0} className="size-5" label={`Average ${(data.average ?? 0).toFixed(1)} out of 5`} />
        <span className="text-muted">
          {data.count} {data.count === 1 ? 'review' : 'reviews'}
        </span>
      </p>
      <ul className="mt-4 max-h-96 divide-y divide-line overflow-y-auto">
        {data.reviews.map((r) => (
          <li key={r.ref} className="py-4">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="font-semibold">{r.customer}</p>
              <Stars rating={r.rating} />
            </div>
            <p className="text-sm text-muted">
              {r.serviceTitle} · {formatDateLong(r.date)} · {r.ref}
            </p>
            {r.comment && <p className="mt-2 whitespace-pre-line break-words">{r.comment}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
