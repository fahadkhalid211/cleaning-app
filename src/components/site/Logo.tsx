'use client';

import Link from 'next/link';
import { BRAND } from '@/lib/config';
import { useI18n } from '@/lib/i18n';

/**
 * Hoodie mark: a magenta lightning bolt, slightly raised, on a yellow gem-shaped badge. Keep the
 * shapes the same as src/app/icon.svg; .hd-mark in globals.css clips the shine to the gem.
 */
export function LogoMark({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <span className={animate ? 'hd-mark hd-animate' : 'hd-mark'} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 200 200" width={size} height={size}>
        <path className="hd-gem" d="M26.2 26.9Q35.6 14 51.6 14L146.7 14Q162.7 14 172.4 26.7L190.5 50.1Q200.2 62.8 190.2 75.3L109.6 176.4Q99.6 188.9 89.6 176.4L9.4 76.2Q-0.6 63.7 8.8 50.8Z" />
        <g className="hd-h">
          <g className="hd-bolt">
            <path className="hd-bolt-shadow" transform="translate(3 4)" d="M78.7 44.8Q82.2 37.6 90.2 37.6L131.8 37.6Q139.8 37.6 136.2 44.7L125.9 65.2Q122.3 72.3 130.3 72.3L149.2 72.3Q157.2 72.3 151.2 77.6L82.9 137.8Q76.9 143.1 79.5 135.5L90.1 105.1Q92.7 97.5 84.7 97.2L61.5 96.2Q53.5 95.9 57 88.7Z" />
            <path className="hd-bolt-face" d="M78.7 44.8Q82.2 37.6 90.2 37.6L131.8 37.6Q139.8 37.6 136.2 44.7L125.9 65.2Q122.3 72.3 130.3 72.3L149.2 72.3Q157.2 72.3 151.2 77.6L82.9 137.8Q76.9 143.1 79.5 135.5L90.1 105.1Q92.7 97.5 84.7 97.2L61.5 96.2Q53.5 95.9 57 88.7Z" />
          </g>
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
