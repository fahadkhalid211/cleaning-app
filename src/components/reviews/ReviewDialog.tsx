'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateLong } from '@/lib/dates';
import type { BookingView } from '@/lib/types';
import { Alert, Button, cx, Modal, TextArea } from '@/components/ui';

const WORDS = {
  en: ['Poor', 'Not great', 'OK', 'Good', 'Excellent'],
  cn: ['很差', '不太满意', '一般', '满意', '非常满意'],
};

/** Stars and an optional comment for one completed clean. Opening it again edits the review. */
export function ReviewDialog({
  booking,
  locale,
  onClose,
  onDone,
}: {
  booking: BookingView | null;
  locale?: string;
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const cn = locale === 'cn';
  const [rating, setRating] = useState(booking?.review?.rating ?? 0);
  const [comment, setComment] = useState(booking?.review?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = booking?.cleaner?.name ?? '';

  async function save() {
    if (!booking) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/bookings/${booking.ref}/review`, { method: 'PUT', body: { rating, comment } });
      onDone(cn ? '感谢您的评价！' : 'Thank you! Your review has been saved.');
    } catch (e) {
      setError((e as ApiError).message);
      setBusy(false);
    }
  }

  return (
    <Modal open={!!booking} onClose={onClose} title={cn ? `评价 ${name} 的服务` : `How did ${name} do?`}>
      {booking && (
        <>
          <p className="text-muted">
            {cn ? '保洁日期：' : 'Your clean on '}
            {formatDateLong(booking.date, locale)}
          </p>
          <fieldset className="mt-5">
            <legend className="sr-only">{cn ? '星级评分' : 'Star rating'}</legend>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="cursor-pointer rounded-xl p-1 has-focus-visible:ring-2 has-focus-visible:ring-ink">
                  <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
                  <span className="sr-only">{cn ? `${n} 星，${WORDS.cn[n - 1]}` : `${n} ${n === 1 ? 'star' : 'stars'}, ${WORDS.en[n - 1]}`}</span>
                  <Star className={cx('size-10 transition', n <= rating ? 'fill-amber-400 text-amber-400' : 'fill-soft text-muted/50')} aria-hidden />
                </label>
              ))}
            </div>
            <p className="mt-1 min-h-6 font-semibold" aria-hidden>
              {rating > 0 && WORDS[cn ? 'cn' : 'en'][rating - 1]}
            </p>
          </fieldset>
          <TextArea
            className="mt-3"
            label={cn ? '留言（选填）' : 'Comment (optional)'}
            hint={cn ? `${name} 和我们的团队会看到您的名字、评分和留言。` : `${name} and our team will see your first name, stars and comment.`}
            value={comment}
            maxLength={1000}
            onChange={(e) => setComment(e.target.value)}
          />
          {error && <Alert tone="error" className="mt-4">{error}</Alert>}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>
              {cn ? '以后再说' : 'Not now'}
            </Button>
            <Button onClick={save} loading={busy} disabled={rating === 0}>
              {cn ? '提交评价' : 'Save review'}
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
