'use client';

import Link from 'next/link';
import { BRAND } from '@/lib/config';
import { useI18n } from '@/lib/i18n';

/**
 * Hoodie mark: a heavy slanted H with soft corners on a round green badge. The right stem is
 * cut short and a "just cleaned" sparkle finishes it. The pieces are separate so the H can be
 * drawn in (`animate`). Keep the shapes the same as src/app/icon.svg.
 */
export function LogoMark({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <span className={animate ? 'hd-mark hd-animate' : 'hd-mark'} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 200 200" width={size} height={size}>
        <g className="hd-h">
          <g transform="matrix(1 0 -0.25 1 25 0)">
            <rect className="hd-stem-l" x="47" y="46" width="32" height="108" rx="8" />
            <rect className="hd-bar" x="70" y="89" width="52" height="27" />
            <rect className="hd-stem-r" x="113" y="76" width="32" height="78" rx="8" />
          </g>
        </g>
        <path className="hd-spark" d="M141 27Q144.5 46.5 164 50Q144.5 53.5 141 73Q137.5 53.5 118 50Q137.5 46.5 141 27Z" />
      </svg>
    </span>
  );
}

export function Logo({ href, tone = 'dark' }: { href?: string; tone?: 'dark' | 'light' }) {
  const { l } = useI18n();
  const targetHref = href ?? l('/');

  return (
    <Link
      href={targetHref}
      className="hd-logo inline-flex items-center gap-2.5 font-display font-semibold text-[1.5rem] tracking-[-0.04em]"
      aria-label={`${BRAND.name} home`}
    >
      <LogoMark animate />
      <span className={`hd-word ${tone === 'light' ? 'text-white' : 'text-ink'}`}>{BRAND.name}</span>
    </Link>
  );
}
