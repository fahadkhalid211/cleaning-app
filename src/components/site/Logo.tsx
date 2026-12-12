'use client';

import Link from 'next/link';
import { BRAND } from '@/lib/config';
import { useI18n } from '@/lib/i18n';

/**
 * Hoodie mark: a heavy slanted H, cut flat top and bottom, on a round green badge.
 * One solid shape so it stays clear at favicon size (src/app/icon.svg uses the same path).
 */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <span className="hd-mark" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="-49 -50 200 200" width={size} height={size}>
        <path className="hd-h" d="M36 0H62L45.62 39H65.62L82 0H108L66 100H40L56.38 61H36.38L20 100H-6Z" />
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
      <LogoMark />
      <span className={tone === 'light' ? 'text-white' : 'text-ink'}>{BRAND.name}</span>
    </Link>
  );
}
