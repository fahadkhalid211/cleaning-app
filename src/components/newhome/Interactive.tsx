'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCheck, Sparkles } from 'lucide-react';
import { BRAND } from '@/lib/config';
import s from './newhome.module.css';
import { HOME_COPY, type HomeLocale } from './copy';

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
export function ComparePhones({ locale }: { locale: HomeLocale }) {
  const { cases, labels: t } = HOME_COPY[locale].compare;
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
    // Replay the chat from the start whenever the tab changes or it scrolls back into view.
    const z = setTimeout(() => setPhase(0), 0);
    const a = setTimeout(() => setPhase(1), 700);
    const b = setTimeout(() => setPhase(2), 2300);
    return () => {
      clearTimeout(z);
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [tab, inView]);

  const c = cases[tab];
  const phone = 'relative mx-auto w-full max-w-[330px] rounded-[44px] border-[6px] p-4 pt-3 min-h-[440px] flex flex-col';
  return (
    <div ref={ref}>
      <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label={t.examples}>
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
              <p className="text-sm font-semibold">{t.otherName}</p>
              <p className="text-xs text-white/50">{t.otherSub}</p>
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
          <div className="mt-auto rounded-full bg-white/10 px-4 py-2.5 text-sm text-white/40">{t.waiting}</div>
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
              <p className="text-xs text-[var(--nh-green-deep)]">{t.brandSub}</p>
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
                  <CheckCheck className="size-4" aria-hidden /> {t.booked}
                </p>
                <p className="mt-1">{c.done}</p>
              </div>
            )}
          </div>
          {phase >= 2 ? (
            <p key={`h3${tab}`} className={cx(s.bubbleIn, 'mt-auto text-center text-sm text-[var(--nh-muted)]')}>
              {t.doneIn} <span className="font-semibold text-[var(--nh-ink)]">{t.seconds(c.seconds)}</span>
            </p>
          ) : (
            <div className="mt-auto rounded-full bg-[var(--nh-bg)] px-4 py-2.5 text-sm text-[var(--nh-muted)] ring-1 ring-[var(--nh-line)]">
              {t.prompt}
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

export function WeekCarousel({ items, prevLabel, nextLabel }: { items: WeekItem[]; prevLabel: string; nextLabel: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const go = (dir: number) => ref.current?.scrollBy({ left: dir * Math.min(380, ref.current.clientWidth * 0.85), behavior: 'smooth' });
  const btn =
    'flex size-12 items-center justify-center rounded-full bg-white ring-1 ring-[var(--nh-line)] hover:bg-[var(--nh-ink)] hover:text-white transition-colors';
  return (
    <div>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 flex justify-end gap-2 -mt-16 mb-6">
        <button type="button" className={btn} onClick={() => go(-1)} aria-label={prevLabel}>
          <ArrowLeft className="size-5" aria-hidden />
        </button>
        <button type="button" className={btn} onClick={() => go(1)} aria-label={nextLabel}>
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
