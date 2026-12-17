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
          <path className="hd-bolt" transform="translate(100 100) scale(.85) translate(-100 -100)" d="M76.1 42.1Q80 34 89 34L133 34Q142 34 138.1 42.1L123.9 71.9Q120 80 129 80L149 80Q158 80 151.5 86.2L74.5 159.8Q68 166 71.3 157.6L86.7 118.4Q90 110 81 110L53 110Q44 110 47.9 101.9Z" />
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
