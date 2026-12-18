import { Star } from 'lucide-react';
import { cx } from '@/components/styles';

/** Read-only star rating. */
export function Stars({ rating, className = 'size-4', label }: { rating: number; className?: string; label?: string }) {
  return (
    <span className="inline-flex shrink-0 gap-0.5" role="img" aria-label={label ?? `${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cx(className, n <= Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'fill-line text-line')} aria-hidden />
      ))}
    </span>
  );
}
