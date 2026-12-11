'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCheck, Home, Menu, Sparkles, X } from 'lucide-react';
import { BRAND } from '@/lib/config';
import s from './newhome.module.css';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ---------- Blur-in on scroll ---------- */
export function Reveal({
  children,
  delay = 0,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: 'div' | 'li' | 'section' | 'span';
}) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag
      ref={ref as never}
      className={cx(s.reveal, shown && s.revealed, className)}
      style={{ ['--d' as string]: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}

/* ---------- Thin progress bar at the very top ---------- */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight;
        if (ref.current) ref.current.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      });
    };
    on();
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  return (
    <div className="fixed inset-x-0 top-0 z-[60] h-[3px]">
      <div ref={ref} className={cx(s.progress, 'h-full bg-[var(--nh-green)]')} style={{ transform: 'scaleX(0)' }} />
    </div>
  );
}

/* ---------- Floating nav: round logo, centre pill, menu ---------- */
export function TopNav({ locale, links }: { locale: string; links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(scrollY > 24);
    on();
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  const round = 'flex size-11 items-center justify-center rounded-full bg-white shadow-[0_4px_18px_rgb(4_41_27/0.10)] ring-1 ring-black/5';
  return (
    <>
      <header className="fixed inset-x-0 top-3 z-50 px-4 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href={`/${locale}/new-home`} className={cx(round, 'font-bold text-lg')} aria-label={`${BRAND.name} home`}>
            <Sparkles className="size-5 text-[var(--nh-green-deep)]" aria-hidden />
          </Link>
          <nav
            aria-label="Main"
            className={cx(
              'hidden md:flex items-center gap-1 rounded-full bg-white/90 p-1.5 backdrop-blur ring-1 ring-black/5 transition-shadow',
              scrolled ? 'shadow-[0_8px_30px_rgb(4_41_27/0.12)]' : 'shadow-[0_4px_18px_rgb(4_41_27/0.08)]',
            )}
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--nh-mint)] px-4 py-2 text-[0.95rem] font-medium">
              <Home className="size-4" aria-hidden /> Home
            </span>
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-full px-4 py-2 text-[0.95rem] font-medium text-[var(--nh-muted)] hover:bg-[var(--nh-mint)] hover:text-[var(--nh-ink)] transition-colors">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href={`/${locale}/book`}
              className="hidden sm:inline-flex h-11 items-center rounded-full bg-[var(--nh-ink)] px-5 font-medium text-white hover:bg-black transition-colors"
            >
              Book a clean
            </Link>
            <button type="button" className={round} onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu className="size-5" aria-hidden />
            </button>
          </div>
        </div>
      </header>
      {open && (
        <div className="fixed inset-0 z-[70] bg-[var(--nh-forest)]/40 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div
            className={cx(s.bubbleIn, 'absolute right-4 top-4 w-[min(92vw,22rem)] rounded-[28px] bg-white p-3 shadow-2xl')}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button type="button" className="flex size-10 items-center justify-center rounded-full hover:bg-[var(--nh-mint)]" onClick={() => setOpen(false)} aria-label="Close menu">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <ul className="px-2 pb-2">
              {[{ href: `/${locale}/new-home`, label: 'Home' }, ...links, { href: `/${locale}/login`, label: 'Log in' }].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-lg font-medium hover:bg-[var(--nh-mint)]" onClick={() => setOpen(false)}>
                    {l.label} <ArrowRight className="size-4 opacity-50" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={`/${locale}/book`} className="flex h-13 items-center justify-center rounded-full bg-[var(--nh-green)] py-3.5 font-semibold text-[var(--nh-ink)]">
              Book a clean
            </Link>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- "A lot less ___." ---------- */
export function RotatingWord({ words, className = '' }: { words: string[]; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % words.length), 2200);
    return () => clearInterval(t);
  }, [words.length]);
  return (
    <span key={i} className={cx(s.word, className)}>
      {words[i]}
    </span>
  );
}

/* ---------- Other sites vs Hoodie, in two phones ---------- */
interface CompareCase {
  tab: string;
  ask: string;
  otherReply: string;
  otherNote: string;
  working: string;
  done: string;
  seconds: number;
}

export function ComparePhones({ cases }: { cases: CompareCase[] }) {
  const [tab, setTab] = useState(0);
  const [phase, setPhase] = useState<0 | 1 | 2>(0);
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView) return;
    setPhase(0);
    const a = setTimeout(() => setPhase(1), 700);
    const b = setTimeout(() => setPhase(2), 2300);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [tab, inView]);

  const c = cases[tab];
  const phone = 'relative mx-auto w-full max-w-[330px] rounded-[44px] border-[6px] p-4 pt-3 min-h-[440px] flex flex-col';
  return (
    <div ref={ref}>
      <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="Examples">
        {cases.map((x, n) => (
          <button
            key={x.tab}
            type="button"
            role="tab"
            aria-selected={n === tab}
            onClick={() => setTab(n)}
            className={cx(
              'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.95rem] font-medium transition-colors',
              n === tab ? 'bg-[var(--nh-ink)] text-white' : 'bg-white text-[var(--nh-muted)] ring-1 ring-[var(--nh-line)] hover:text-[var(--nh-ink)]',
            )}
          >
            {n === tab && <Check className="size-4" aria-hidden />} {x.tab}
          </button>
        ))}
      </div>

      <div className="mt-10 grid gap-8 md:grid-cols-2 md:gap-6 max-w-3xl mx-auto">
        {/* Other sites */}
        <div className={cx(phone, 'border-[#1d1d1d] bg-[#151515] text-white/85')}>
          <StatusBar dark />
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-white/10 text-xs">✉</span>
            <div>
              <p className="text-sm font-semibold">Typical cleaning site</p>
              <p className="text-xs text-white/50">Request a quote</p>
            </div>
          </div>
          <div className="mt-4 space-y-3 font-mono text-[0.82rem] leading-relaxed">
            <p key={`o1${tab}`} className={cx(s.bubbleIn, 'ml-auto w-fit max-w-[85%] rounded-lg bg-white/12 px-3 py-2')}>
              {c.ask}
            </p>
            {phase >= 1 && (
              <p key={`o2${tab}`} className={cx(s.bubbleIn, 'max-w-[90%]')}>
                {c.otherReply}
              </p>
            )}
            {phase >= 2 && (
              <p key={`o3${tab}`} className={cx(s.bubbleIn, 'rounded-lg border border-white/15 px-3 py-2 text-white/60')}>
                {c.otherNote}
              </p>
            )}
          </div>
          <div className="mt-auto rounded-full bg-white/10 px-4 py-2.5 text-sm text-white/40">Waiting for a reply…</div>
        </div>

        {/* Hoodie */}
        <div className={cx(phone, 'border-[var(--nh-forest)] bg-white')}>
          <StatusBar />
          <div className="flex items-center gap-2 border-b border-[var(--nh-line)] pb-3">
            <span className="flex size-8 items-center justify-center rounded-full bg-[var(--nh-green)]">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold">{BRAND.name}</p>
              <p className="text-xs text-[var(--nh-green-deep)]">Books it for you</p>
            </div>
          </div>
          <div className="mt-4 space-y-3 text-[0.92rem]">
            <p key={`h1${tab}`} className={cx(s.bubbleIn, 'ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[var(--nh-mint)] px-3.5 py-2.5')}>
              {c.ask}
            </p>
            {phase === 1 && (
              <p className="flex items-center gap-2 text-[var(--nh-muted)]">
                <span className={s.dots}>
                  <span />
                  <span />
                  <span />
                </span>
                {c.working}
              </p>
            )}
            {phase >= 2 && (
              <div key={`h2${tab}`} className={cx(s.bubbleIn, 'rounded-2xl rounded-bl-md bg-[var(--nh-bg)] px-3.5 py-3 ring-1 ring-[var(--nh-line)]')}>
                <p className="flex items-center gap-1.5 font-semibold text-[var(--nh-green-deep)]">
                  <CheckCheck className="size-4" aria-hidden /> Booked
                </p>
                <p className="mt-1">{c.done}</p>
              </div>
            )}
          </div>
          {phase >= 2 ? (
            <p key={`h3${tab}`} className={cx(s.bubbleIn, 'mt-auto text-center text-sm text-[var(--nh-muted)]')}>
              Done in <span className="font-semibold text-[var(--nh-ink)]">{c.seconds} seconds</span>
            </p>
          ) : (
            <div className="mt-auto rounded-full bg-[var(--nh-bg)] px-4 py-2.5 text-sm text-[var(--nh-muted)] ring-1 ring-[var(--nh-line)]">
              Tell us about your home…
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusBar({ dark = false }: { dark?: boolean }) {
  return (
    <div className={cx('mb-3 flex items-center justify-between px-2 text-xs font-semibold', dark ? 'text-white/80' : 'text-[var(--nh-ink)]')}>
      <span>9:41</span>
      <span className={cx('h-5 w-20 rounded-full', dark ? 'bg-black' : 'bg-[var(--nh-ink)]')} aria-hidden />
      <span aria-hidden>●●●</span>
    </div>
  );
}

/* ---------- A week with Hoodie, sideways ---------- */
export interface WeekItem {
  time: string;
  title: string;
  tag: string;
  win: string;
  ask: string;
  reply: string;
  tone: string;
  icon: ReactNode;
}

export function WeekCarousel({ items }: { items: WeekItem[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const go = (dir: number) => ref.current?.scrollBy({ left: dir * Math.min(380, ref.current.clientWidth * 0.85), behavior: 'smooth' });
  const btn =
    'flex size-12 items-center justify-center rounded-full bg-white ring-1 ring-[var(--nh-line)] hover:bg-[var(--nh-ink)] hover:text-white transition-colors';
  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 flex justify-end gap-2 -mt-16 mb-6">
        <button type="button" className={btn} onClick={() => go(-1)} aria-label="Previous">
          <ArrowLeft className="size-5" aria-hidden />
        </button>
        <button type="button" className={btn} onClick={() => go(1)} aria-label="Next">
          <ArrowRight className="size-5" aria-hidden />
        </button>
      </div>
      <ul
        ref={ref}
        className={cx(s.noScrollbar, 'flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 sm:scroll-px-6 px-4 sm:px-6 pb-6')}
      >
        <li className="hidden xl:block shrink-0 w-[max(0px,calc((100vw-80rem)/2-1.5rem))]" aria-hidden />
        {items.map((it, n) => (
          <Reveal as="li" key={it.time} delay={n * 70} className="snap-start shrink-0 w-[85vw] max-w-[360px]">
            <article className={cx(s.lift, 'flex h-full flex-col rounded-[28px] p-6', it.tone)}>
              <div className="flex items-start justify-between gap-3">
                <span className={cx(s.display, 'text-5xl')}>{it.time}</span>
                <span className="text-sm font-medium text-[var(--nh-muted)] text-right">{it.title}</span>
              </div>
              <div className="mt-6 flex items-center gap-3">
                <span className="flex size-14 items-center justify-center rounded-full bg-white/80">{it.icon}</span>
                <div>
                  <span className="inline-block rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold">{it.tag}</span>
                  <p className="mt-1 font-medium">{it.win}</p>
                </div>
              </div>
              <div className="mt-8 space-y-2 text-[0.93rem]">
                <p className="rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5">{it.ask}</p>
                <p className="ml-6 rounded-2xl rounded-br-md bg-[var(--nh-forest)] px-3.5 py-2.5 text-white">{it.reply}</p>
              </div>
            </article>
          </Reveal>
        ))}
      </ul>
    </div>
  );
}
