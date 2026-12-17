'use client';

import Link from 'next/link';
import { BRAND } from '@/lib/config';
import { useI18n } from '@/lib/i18n';

/**
 * Hoodie mark: a lightning bolt on a round green badge. Keep the shape the
 * same as src/app/icon.svg.
 */
export function LogoMark({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <span className={animate ? 'hd-mark hd-animate' : 'hd-mark'} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 200 200" width={size} height={size}>
        <g className="hd-h">
          <path className="hd-bolt" transform="translate(100 100) scale(.85) translate(-100 -100)" d="M80 34L142 34L120 80L158 80L68 166L90 110L44 110Z" />
        </g>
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
