'use client';

import Link from 'next/link';
import { BRAND } from '@/lib/config';
import { useI18n } from '@/lib/i18n';

/**
 * Hoodie mark: a heavy slanted H, cut flat top and bottom, on a round green badge, with a
 * small "just cleaned" sparkle in the open corner. The H is two stems and a bar so it can be
 * drawn in (`animate`); together they make the same shape as src/app/icon.svg.
 */
export function LogoMark({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <span className={animate ? 'hd-mark hd-animate' : 'hd-mark'} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="-49 -50 200 200" width={size} height={size}>
        <g className="hd-h">
          <path className="hd-stem-l" d="M36 0H62L20 100H-6Z" />
          <path className="hd-bar" d="M40 39H71L62 61H31Z" />
          <path className="hd-stem-r" d="M82 0H108L66 100H40Z" />
        </g>
        <path className="hd-spark" d="M108 55Q111.5 74.5 131 78Q111.5 81.5 108 101Q104.5 81.5 85 78Q104.5 74.5 108 55Z" />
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
