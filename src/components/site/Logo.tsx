'use client';

import Link from 'next/link';
import { useId } from 'react';
import { BRAND } from '@/lib/config';
import { useI18n } from '@/lib/i18n';

/**
 * Hoodie mark: a glossy yellow diamond with a puffy magenta lightning bolt. Keep the shapes the
 * same as src/app/icon.svg; .hd-mark in globals.css clips the shine to the diamond.
 */
const OUTER = 'M21.6 30.5Q38 9 65 9L135 9Q162 9 178.4 30.5L187.6 42.5Q204 64 187.4 85.3L116.6 176.7Q100 198 83.4 176.7L12.6 85.3Q-4 64 12.4 42.5Z';
const FACE = 'M28 31.2Q42 13 65 13L135 13Q158 13 172 31.2L181 42.8Q195 61 180.9 79.1L114.1 164.9Q100 183 85.9 164.9L19.1 79.1Q5 61 19 42.8Z';
const BOLT = 'M84.6 32.4Q89.2 24.6 98.2 24.3L129.9 23.5Q138.9 23.2 135.5 31.5L126.9 52.7Q123.5 61 132.5 61.5L151.6 62.6Q160.6 63.1 153.9 69.2L82.6 134Q75.9 140.1 79.3 131.8L90.7 103.6Q94.1 95.3 85.2 94L60.3 90.3Q51.4 89 56 81.2Z';

export function LogoMark({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  // Ids are per instance, so a hidden copy of the logo can't break another's gradients.
  const id = useId().replace(/:/g, '');
  const url = (name: string) => `url(#${id}${name})`;

  return (
    <span className={animate ? 'hd-mark hd-animate' : 'hd-mark'} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="-6 -5 212 212" width={size} height={size}>
        <defs>
          <linearGradient id={`${id}e`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff56b" />
            <stop offset=".5" stopColor="#f1d500" />
            <stop offset="1" stopColor="#d9a800" />
          </linearGradient>
          <radialGradient id={`${id}f`} cx=".36" cy=".24" r=".85">
            <stop offset="0" stopColor="#fffe8a" />
            <stop offset=".45" stopColor="#fbf514" />
            <stop offset="1" stopColor="#f2d900" />
          </radialGradient>
          <linearGradient id={`${id}b`} x1=".1" y1="0" x2=".8" y2="1">
            <stop offset="0" stopColor="#f4348f" />
            <stop offset=".5" stopColor="#da0a6f" />
            <stop offset="1" stopColor="#b00058" />
          </linearGradient>
          <filter id={`${id}s`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
          <clipPath id={`${id}c`}>
            <path d={BOLT} />
          </clipPath>
        </defs>
        <path fill={url('e')} d={OUTER} />
        <path fill={url('f')} d={FACE} />
        <path fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".75" d="M19 58L43 27Q47 22 55 21L110 21" />
        <g className="hd-h">
          <g className="hd-bolt">
            <path fill="#8a6a00" opacity=".45" transform="translate(4 8)" filter={url('s')} d={BOLT} />
            <path fill="#8f0047" transform="translate(2.5 4.5)" d={BOLT} />
            <path fill={url('b')} d={BOLT} />
            <g clipPath={url('c')}>
              <path fill="none" stroke="#ff8cc4" strokeWidth="5" opacity=".8" transform="translate(1.5 2.5)" d={BOLT} />
            </g>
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
