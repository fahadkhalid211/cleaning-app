import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import {
  ArrowRight,
  BadgeCheck,
  Bath,
  Building2,
  CalendarClock,
  Check,
  Coffee,
  Hammer,
  KeyRound,
  Lock,
  Phone,
  Play,
  RefreshCcw,
  Shirt,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Wind,
  X,
} from 'lucide-react';
import { BRAND, formatMoney } from '@/lib/config';
import { getCatalog } from '@/lib/server/catalog';
import { servicePath } from '@/lib/service-slugs';
import s from '@/components/newhome/newhome.module.css';
import { ComparePhones, Reveal, RotatingWord, ScrollProgress, WeekCarousel } from '@/components/newhome/Interactive';
import { getDictionary } from '@/lib/i18n';
import { HOME_COPY, type HomeCopy } from '@/components/newhome/copy';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = getDictionary(locale);

  return {
    title: dict.home.metaTitle,
    description: dict.home.metaDesc,
    alternates: {
      canonical: `${BRAND.url}/${locale === 'cn' ? 'cn' : 'en'}`,
      languages: {
        en: `${BRAND.url}/en`,
        zh: `${BRAND.url}/cn`,
        'zh-CN': `${BRAND.url}/cn`,
      },
    },
    openGraph: {
      title: dict.home.metaTitle,
      description: dict.home.metaDesc,
      url: `${BRAND.url}/${locale === 'cn' ? 'cn' : 'en'}`,
      locale: locale === 'cn' ? 'zh_CN' : 'en_GB',
    },
  };
}


const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p className={cx('text-[0.8rem] font-semibold uppercase tracking-[0.14em]', light ? 'text-[var(--nh-green)]' : 'text-[var(--nh-green-deep)]')}>
      {children}
    </p>
  );
}

function Sticker({ children, green = false, tilt = -2, late = false }: { children: React.ReactNode; green?: boolean; tilt?: number; late?: boolean }) {
  return (
    <span
      className={cx(s.sticker, green ? s.stickerGreen : s.stickerWhite, late ? s.popInLate : s.popIn)}
      style={{ ['--tilt' as string]: `${tilt}deg` }}
    >
      {children}
    </span>
  );
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw === 'cn' ? 'cn' : 'en';
  const l = (p: string) => `/${locale}${p}`;
  const c = HOME_COPY[locale];
  const WEEK_LOOK = [
    { tone: 'bg-[var(--nh-cream)]', icon: <Sparkles className="size-6" aria-hidden /> },
    { tone: 'bg-[var(--nh-sky)]', icon: <Shirt className="size-6" aria-hidden /> },
    { tone: 'bg-[var(--nh-mint)]', icon: <Wind className="size-6" aria-hidden /> },
    { tone: 'bg-[var(--nh-lilac)]', icon: <KeyRound className="size-6" aria-hidden /> },
    { tone: 'bg-[var(--nh-blush)]', icon: <Coffee className="size-6" aria-hidden /> },
    { tone: 'bg-[var(--nh-cream)]', icon: <Truck className="size-6" aria-hidden /> },
    { tone: 'bg-[var(--nh-sky)]', icon: <CalendarClock className="size-6" aria-hidden /> },
  ];

  return (
    <div className={cx(s.root, locale === 'cn' && s.cjk)}>
      <ScrollProgress />
      {/* ---------- Hero ---------- */}
      <section className="relative flex min-h-[calc(100svh-5rem)] flex-col items-center justify-center px-4 pt-10 pb-14 text-center">
        <h1 className={cx(s.display, 'text-[3.4rem] leading-[0.95] sm:text-[5.5rem] lg:text-[6.8rem]')}>
          <span className="inline-block text-[0.55em]">
            <Sticker tilt={-3}>{c.hero.sticker}</Sticker>
          </span>
          <br />
          {c.hero.lead} <Sticker green tilt={-2} late>{c.hero.highlight}</Sticker>
          {c.hero.end}
        </h1>
        <Reveal delay={250}>
          <p className="mx-auto mt-7 max-w-xl text-lg sm:text-xl text-[var(--nh-muted)] leading-relaxed">
            {c.hero.sub}
          </p>
        </Reveal>
        <Reveal delay={400}>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link
              href={l('/book')}
              className="group inline-flex items-center gap-4 rounded-full bg-[var(--nh-green)] py-2 pl-6 pr-2 text-lg font-medium shadow-[0_10px_30px_-10px_rgb(247_251_6/0.8)] transition-transform hover:-translate-y-0.5"
            >
              {c.hero.book}
              <span className="flex size-10 items-center justify-center rounded-full bg-[var(--nh-ink)] text-[var(--nh-green)] transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="size-5" aria-hidden />
              </span>
            </Link>
            <a
              href="#compare"
              className="group inline-flex items-center gap-4 rounded-full border-2 border-[var(--nh-ink)] bg-white py-1.5 pl-6 pr-1.5 text-lg font-medium transition-transform hover:-translate-y-0.5"
            >
              {c.hero.how}
              <span className="flex size-10 items-center justify-center rounded-full bg-[var(--nh-ink)] text-[var(--nh-green)]">
                <Play className="size-4 fill-current" aria-hidden />
              </span>
            </a>
          </div>
        </Reveal>
        <Reveal delay={550} className="mt-14">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <span className="inline-flex items-center gap-3 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-[0_4px_18px_rgb(42_10_30/0.08)]">
              <span className="flex -space-x-2" aria-hidden>
                {['#ffd7a8', '#bfe6d3', '#c9d8ff', '#ffc9c0'].map((c) => (
                  <span key={c} className="size-8 rounded-full ring-2 ring-white" style={{ background: c }} />
                ))}
              </span>
              <span className="text-[0.95rem] font-medium">
                <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={c.hero.rated}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} className="size-3.5 fill-current" aria-hidden />
                  ))}
                </span>{' '}
                {c.hero.loved}
              </span>
            </span>
            <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-[0.95rem] text-[var(--nh-muted)]">
              {c.hero.points.map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <span className="flex size-4 items-center justify-center rounded-full bg-[var(--nh-green)]">
                    <Check className="size-3" strokeWidth={3} aria-hidden />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      {/* ---------- The same week, with and without ---------- */}
      <BeforeAfter c={c} />

      {/* ---------- What you can hand over ---------- */}
      <section className="py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <Eyebrow>{c.services.eyebrow}</Eyebrow>
            <h2 className={cx(s.display, 'mt-4 max-w-3xl text-5xl sm:text-7xl leading-[0.98]')}>
              {c.services.title}
            </h2>
            <p className="mt-6 max-w-2xl text-lg text-[var(--nh-muted)]">
              {c.services.sub}
            </p>
          </Reveal>
          <Suspense fallback={<div className="mt-14 h-[640px] rounded-[32px] bg-white/60" />}>
            <ServiceBento locale={locale} />
          </Suspense>
        </div>
      </section>

      {/* ---------- Other sites vs Hoodie ---------- */}
      <section id="compare" className="scroll-mt-20 bg-gradient-to-b from-[var(--nh-bg)] via-[var(--nh-mint)] to-[var(--nh-bg)] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal className="text-center">
            <Eyebrow>{c.compare.eyebrow(BRAND.name)}</Eyebrow>
            <h2 className={cx(s.display, 'mt-4 text-5xl sm:text-7xl leading-[0.98]')}>
              {c.compare.title}
              <br />
              <span className="text-[var(--nh-green-deep)]">{c.compare.titleBrand(BRAND.name)}</span>
            </h2>
          </Reveal>
          <div className="mt-12">
            <ComparePhones locale={locale} />
          </div>
        </div>
      </section>

      {/* ---------- A week with Hoodie ---------- */}
      <section id="how-it-works" className="scroll-mt-24 py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <Eyebrow>{c.week.eyebrow(BRAND.name)}</Eyebrow>
            <h2 className={cx(s.display, 'mt-4 max-w-3xl pr-28 text-5xl sm:text-7xl leading-[0.98]')}>
              {c.week.title}
            </h2>
          </Reveal>
        </div>
        <div className="mt-24">
          <WeekCarousel
            prevLabel={c.week.prev}
            nextLabel={c.week.next}
            items={c.week.items.map((it, n) => ({ ...it, ...WEEK_LOOK[n % WEEK_LOOK.length] }))}
          />
        </div>
      </section>

      {/* ---------- Pricing on green ---------- */}
      <Suspense fallback={<div className="h-[900px] bg-[var(--nh-green)]" />}>
        <Pricing locale={locale} />
      </Suspense>

      {/* ---------- Trust ---------- */}
      <section className="py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <Eyebrow>{c.trust.eyebrow}</Eyebrow>
            <h2 className={cx(s.display, 'mt-4 max-w-3xl text-5xl sm:text-7xl leading-[0.98]')}>{c.trust.title}</h2>
          </Reveal>
          <div className="mt-14 grid gap-5 lg:grid-cols-2">
            <Reveal className="h-full">
              <article className={cx(s.lift, 'flex h-full flex-col rounded-[32px] bg-[var(--nh-cream)] p-7 sm:p-9')}>
                <div className="mx-auto w-full max-w-md rounded-3xl bg-[var(--nh-forest)] p-5 text-white shadow-xl">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-full bg-[var(--nh-green)] text-[var(--nh-ink)]">
                      <Phone className="size-5" aria-hidden />
                    </span>
                    <div>
                      <p className="font-semibold">{c.trust.phoneTitle}</p>
                      <p className="text-sm text-[var(--nh-green)]">{BRAND.phone}</p>
                    </div>
                  </div>
                  <svg viewBox="0 0 300 40" className="mt-4 w-full" aria-hidden>
                    <path className={s.wave} d="M0 20 Q 15 2 30 20 T 60 20 T 90 20 T 120 20 T 150 20 T 180 20 T 210 20 T 240 20 T 270 20 T 300 20" fill="none" stroke="var(--nh-green)" strokeWidth="3" />
                  </svg>
                  <p className="mt-3 text-sm text-white/75">{c.trust.phoneQuote}</p>
                </div>
                <h3 className={cx(s.display, 'mt-auto pt-10 text-3xl sm:text-4xl')}>{c.trust.skipTitle}</h3>
                <p className="mt-3 text-lg text-[var(--nh-muted)]">{c.trust.skipSub}</p>
              </article>
            </Reveal>
            <Reveal delay={120} className="h-full">
              <article className={cx(s.lift, 'flex h-full flex-col rounded-[32px] bg-[var(--nh-mint)] p-7 sm:p-9')}>
                <div className="flex justify-center py-4">
                  <span className={cx(s.float, 'flex size-36 items-center justify-center rounded-[40px] bg-[var(--nh-green)] shadow-[0_20px_50px_-15px_rgb(184_5_102/0.7)]')}>
                    <ShieldCheck className="size-20" strokeWidth={1.6} aria-hidden />
                  </span>
                </div>
                <h3 className={cx(s.display, 'mt-auto pt-8 text-3xl sm:text-4xl')}>{c.trust.peaceTitle}</h3>
                <ul className="mt-5 space-y-3 text-lg">
                  {c.trust.peacePoints.map((t) => (
                    <li key={t} className="flex gap-3">
                      <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--nh-green)]">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-wrap gap-2">
                  {c.trust.badges.map((b) => (
                    <span key={b} className="rounded-full bg-white px-3 py-1 text-sm font-semibold">
                      {b}
                    </span>
                  ))}
                </div>
              </article>
            </Reveal>
            <Reveal className="h-full">
              <article className={cx(s.lift, 'flex h-full flex-col rounded-[32px] bg-[var(--nh-sky)] p-7 sm:p-9')}>
                <div className="flex flex-wrap justify-center gap-3 py-4">
                  {[
                    <RefreshCcw key="a" className="size-5" aria-hidden />,
                    <CalendarClock key="b" className="size-5" aria-hidden />,
                    <BadgeCheck key="c" className="size-5" aria-hidden />,
                    <Lock key="d" className="size-5" aria-hidden />,
                  ].map((i, n) => ({ i, t: c.trust.riskChips[n] })).map((x) => (
                    <span key={x.t} className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 font-medium shadow-sm">
                      {x.i} {x.t}
                    </span>
                  ))}
                </div>
                <h3 className={cx(s.display, 'mt-auto pt-8 text-3xl sm:text-4xl')}>{c.trust.riskTitle}</h3>
                <p className="mt-3 text-lg text-[var(--nh-muted)]">
                  {c.trust.riskSub}
                </p>
              </article>
            </Reveal>
            <Reveal delay={120} className="h-full">
              <article className="flex h-full flex-col justify-between rounded-[32px] bg-white p-7 sm:p-9 ring-1 ring-[var(--nh-line)]">
                <p className={cx(s.display, 'text-3xl sm:text-4xl leading-tight')}>
                  {c.trust.quote}
                </p>
                <div className="mt-10 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-12 items-center justify-center rounded-full bg-[var(--nh-green)] font-semibold">P</span>
                    <div>
                      <p className="font-semibold">{c.trust.quoteName}</p>
                      <p className="text-sm text-[var(--nh-muted)]">{c.trust.quoteWho}</p>
                    </div>
                  </div>
                  <span className="inline-flex text-amber-500" aria-label={c.hero.rated}>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Star key={i} className="size-5 fill-current" aria-hidden />
                    ))}
                  </span>
                </div>
              </article>
            </Reveal>
          </div>
        </div>
      </section>

      <Faq locale={locale} />
      <Business locale={locale} />

      {/* ---------- Closing: dark forest ---------- */}
      <section className="relative bg-[var(--nh-forest)] pt-20 text-white">
        <div className="space-y-3">
          <ChipRow items={c.closing.chipsA} />
          <ChipRow reverse items={c.closing.chipsB} />
        </div>
        <div className="mx-auto max-w-4xl px-4 pt-24 pb-28 text-center border-b border-white/10">
          <Reveal>
            <h2 className={cx(s.display, 'text-6xl sm:text-8xl leading-[0.95]')}>
              {c.hero.sticker}
              <br />
              {c.hero.lead}{' '}
              <span className={cx(s.sticker, s.stickerGreen, 'text-[var(--nh-ink)] !border-white !shadow-[0_0.09em_0_#fff]')}>{c.hero.highlight}</span>
              {c.hero.end}
            </h2>
            <p className="mx-auto mt-7 max-w-lg text-lg text-white/70">
              {c.closing.sub}
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link href={l('/book')} className="inline-flex h-14 items-center gap-3 rounded-full bg-[var(--nh-green)] px-7 text-lg font-semibold text-[var(--nh-ink)] hover:-translate-y-0.5 transition-transform">
                {c.hero.book} <ArrowRight className="size-5" aria-hidden />
              </Link>
              <a href={BRAND.phoneHref} className="inline-flex h-14 items-center gap-3 rounded-full bg-white px-7 text-lg font-semibold text-[var(--nh-ink)] hover:-translate-y-0.5 transition-transform">
                <Phone className="size-5" aria-hidden /> {BRAND.phone}
              </a>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

/* ---------- Sections that need server data ---------- */

const SERVICE_LOOK: Record<string, { tone: string; icon: React.ReactNode; span: string }> = {
  regular: { tone: 'bg-[var(--nh-cream)]', icon: <Sparkles className="size-7" aria-hidden />, span: 'lg:col-span-2' },
  deep: { tone: 'bg-[var(--nh-sky)]', icon: <Bath className="size-7" aria-hidden />, span: '' },
  end_of_tenancy: { tone: 'bg-[var(--nh-blush)]', icon: <KeyRound className="size-7" aria-hidden />, span: '' },
  airbnb: { tone: 'bg-[var(--nh-lilac)]', icon: <Building2 className="size-7" aria-hidden />, span: '' },
  after_builders: { tone: 'bg-[var(--nh-mint)]', icon: <Hammer className="size-7" aria-hidden />, span: '' },
};

async function ServiceBento({ locale }: { locale: 'en' | 'cn' }) {
  await connection();
  const { services } = getCatalog();
  const c = HOME_COPY[locale];
  const names = getDictionary(locale).servicesCatalog;
  return (
    <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((sv, n) => {
        const look = SERVICE_LOOK[sv.id] ?? SERVICE_LOOK.regular;
        return (
          <Reveal as="li" key={sv.id} delay={n * 90} className={look.span}>
            <Link
              href={`/${locale}${servicePath(sv.id)}`}
              className={cx(s.lift, 'group flex h-full min-h-72 flex-col rounded-[32px] p-7', look.tone)}
            >
              <div className="flex items-start justify-between">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-white/80">{look.icon}</span>
                <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold">
                  {c.services.from(formatMoney(sv.hourlyRate))}
                </span>
              </div>
              <h3 className={cx(s.display, 'mt-auto pt-10 text-3xl sm:text-4xl')}>{names?.[sv.id]?.title ?? sv.title}</h3>
              <p className="mt-2 text-[var(--nh-muted)]">{names?.[sv.id]?.short ?? sv.short}</p>
              <span className="mt-5 inline-flex items-center gap-2 font-semibold">
                {c.services.details} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </span>
            </Link>
          </Reveal>
        );
      })}
    </ul>
  );
}

async function Pricing({ locale }: { locale: 'en' | 'cn' }) {
  await connection();
  const { services } = getCatalog();
  const p = HOME_COPY[locale].pricing;
  const names = getDictionary(locale).servicesCatalog;
  const by = (id: string) => services.find((x) => x.id === id);
  const regular = by('regular') ?? services[0];
  const deep = by('deep');
  const eot = by('end_of_tenancy');
  const deepPoints = [...p.deep.points];
  deepPoints.splice(2, 0, eot ? p.deep.eot(formatMoney(eot.hourlyRate)) : p.deep.eotFallback);
  const cards = [
    { no: 'No. 001', name: p.diy.name, price: p.diy.price, sub: p.diy.sub, bad: true, points: p.diy.points },
    {
      no: 'No. 002',
      name: (regular && (names?.[regular.id]?.title ?? regular.title)) || p.regular.fallbackName,
      price: regular ? p.perHour(formatMoney(regular.hourlyRate)) : '',
      sub: p.regular.sub,
      popular: true,
      points: p.regular.points,
      cta: { label: p.regular.cta, href: `/${locale}/book?service=regular` },
    },
    {
      no: 'No. 003',
      name: p.deep.name,
      price: deep ? p.fromPerHour(formatMoney(deep.hourlyRate)) : p.askUs,
      sub: p.deep.sub,
      points: deepPoints,
      cta: { label: p.deep.cta, href: `/${locale}/book?service=deep` },
    },
  ];
  return (
    <section id="prices" className="scroll-mt-24 relative overflow-hidden bg-[var(--nh-green)] py-24 sm:py-32">
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-40" viewBox="0 0 1200 900" preserveAspectRatio="none" aria-hidden>
        <path d="M-50 220 C 250 80, 520 420, 820 260 S 1150 120, 1260 300" fill="none" stroke="var(--nh-ink)" strokeWidth="1.2" />
        <path d="M-50 700 C 300 520, 600 860, 900 640 S 1150 560, 1260 720" fill="none" stroke="var(--nh-ink)" strokeWidth="1.2" />
      </svg>
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="text-center">
          <span className="inline-block rounded-full bg-[var(--nh-ink)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--nh-green)]">{p.badge}</span>
          <h2 className={cx(s.display, 'mx-auto mt-5 max-w-3xl text-5xl sm:text-7xl leading-[0.98]')}>{p.title}</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-[var(--nh-ink)]/75">
            {p.sub}
          </p>
        </Reveal>
        <ul className="mt-14 grid gap-5 lg:grid-cols-3 lg:items-stretch">
          {cards.map((c, n) => (
            <Reveal as="li" key={c.no} delay={n * 110} className={cx('relative', c.popular && 'lg:-mt-4 lg:mb-[-1rem]')}>
              {c.popular && (
                <span className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[var(--nh-ink)] px-3 py-1 text-sm font-semibold text-white">
                  {p.popular}
                </span>
              )}
              <article
                className={cx(
                  s.lift,
                  'flex h-full flex-col rounded-[28px] p-7',
                  c.popular ? 'bg-[#ff9fd0] ring-2 ring-[var(--nh-ink)]' : c.bad ? 'bg-white/45' : 'bg-white/80',
                )}
              >
                <div className="flex items-center justify-between">
                  <h3 className={cx(s.display, 'text-2xl')}>{c.name}</h3>
                  <span className="text-sm font-medium text-[var(--nh-ink)]/55">{c.no}</span>
                </div>
                <p className={cx(s.display, 'mt-5 text-4xl')}>{c.price}</p>
                <p className="mt-1 text-[var(--nh-ink)]/70">{c.sub}</p>
                <hr className="my-6 border-dashed border-[var(--nh-ink)]/25" />
                <ul className="space-y-3">
                  {c.points.map((p) => (
                    <li key={p} className="flex gap-3">
                      <span
                        className={cx(
                          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full',
                          c.bad ? 'bg-[var(--nh-ink)]/10' : 'bg-[var(--nh-ink)] text-[var(--nh-green)]',
                        )}
                      >
                        {c.bad ? <X className="size-3" strokeWidth={3} aria-hidden /> : <Check className="size-3" strokeWidth={3} aria-hidden />}
                      </span>
                      <span className={c.bad ? 'text-[var(--nh-ink)]/65' : ''}>{p}</span>
                    </li>
                  ))}
                </ul>
                {c.cta && (
                  <Link
                    href={c.cta.href}
                    className={cx(
                      'mt-8 inline-flex h-13 items-center justify-center gap-2 rounded-full py-3.5 font-semibold transition-colors',
                      c.popular ? 'bg-[var(--nh-ink)] text-white hover:bg-black' : 'border-2 border-[var(--nh-ink)] hover:bg-white',
                    )}
                  >
                    {c.cta.label} <ArrowRight className="size-4" aria-hidden />
                  </Link>
                )}
              </article>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Pieces ---------- */

function ChipRow({ items, reverse = false }: { items: string[]; reverse?: boolean }) {
  const doubled = [...items, ...items];
  return (
    <div className={cx(s.marqueeWrap, 'overflow-hidden')}>
      <ul className={cx(s.marquee, reverse && s.marqueeReverse, 'gap-3 pr-3')}>
        {doubled.map((t, i) => (
          <li
            key={i}
            aria-hidden={i >= items.length}
            className={cx(
              'shrink-0 rounded-full px-5 py-2.5 font-semibold whitespace-nowrap',
              i % 3 === 1 ? 'bg-white/10 text-white' : 'bg-[var(--nh-mint)] text-[var(--nh-ink)]',
            )}
          >
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FeedCard({ t, d, dark = false, n }: { t: string; d: string; dark?: boolean; n: number }) {
  return (
    <li
      className={cx(
        'rounded-2xl p-4',
        dark ? 'bg-white/[0.08] text-white ring-1 ring-white/10' : 'bg-white text-[var(--nh-ink)]/55 ring-1 ring-[var(--nh-line)]',
      )}
    >
      <p className="flex items-center gap-2 text-sm font-semibold">
        <span
          className={cx(
            'flex size-6 items-center justify-center rounded-md text-[0.7rem]',
            dark ? 'bg-[var(--nh-green)] text-[var(--nh-ink)]' : 'bg-[var(--nh-ink)]/10',
          )}
        >
          {(n % 6) + 1}
        </span>
        {t}
      </p>
      <p className={cx('mt-2 text-[1.05rem] leading-snug', dark ? 'text-white/90' : '')}>{d}</p>
    </li>
  );
}

function BeforeAfter({ c }: { c: HomeCopy }) {
  const b = c.beforeAfter;
  const col = 'relative h-[460px] sm:h-[520px] overflow-hidden rounded-[36px] p-4 pt-14';
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr_1fr]">
        <Reveal className="order-2 lg:order-1">
          <div className={cx(col, 'bg-[#f7eef3]')}>
            <span className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-wide text-[var(--nh-muted)]">
              {b.diyLabel}
            </span>
            <div className={cx(s.feedMask, 'h-full')}>
              <ul className={cx(s.feedSlow, 'space-y-3')}>
                {[...b.diy, ...b.diy].map((x, i) => (
                  <FeedCard key={i} n={i} {...x} />
                ))}
              </ul>
            </div>
          </div>
        </Reveal>

        <Reveal className="order-1 lg:order-2 text-center">
          <span className="inline-block rounded-full bg-[var(--nh-mint)] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--nh-green-deep)]">
            {b.badge(BRAND.name)}
          </span>
          <h2 className={cx(s.display, 'mt-5 text-4xl sm:text-5xl leading-[1.02]')}>
            {b.title}
            <br />
            <RotatingWord
              className="text-[var(--nh-green-deep)]"
              words={b.words}
            />
          </h2>
          <a
            href="#compare"
            className="mt-8 inline-flex size-14 items-center justify-center rounded-full bg-[var(--nh-ink)] text-[var(--nh-green)] shadow-[0_0_0_8px_rgb(247_251_6/0.18)] transition-transform hover:scale-105"
            aria-label={c.hero.how}
          >
            <ArrowRight className="size-6" aria-hidden />
          </a>
        </Reveal>

        <Reveal className="order-3" delay={150}>
          <div className={cx(col, 'bg-[var(--nh-forest)] shadow-[0_30px_60px_-25px_rgb(43_10_31/0.6)]')}>
            <span className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full bg-[var(--nh-green)] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[var(--nh-ink)]">
              {b.withLabel(BRAND.name)}
            </span>
            <div className={cx(s.feedMask, 'h-full')}>
              <ul className={cx(s.feed, 'space-y-3')}>
                {[...b.with, ...b.with].map((x, i) => (
                  <FeedCard key={i} n={i} dark {...x} />
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- FAQ and business (bilingual copy from the dictionaries) ---------- */

function Faq({ locale }: { locale: string }) {
  const f = getDictionary(locale).home.faqSection;
  return (
    <section id="faq" className="scroll-mt-24 py-24 sm:py-32">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <Reveal className="text-center">
          <Eyebrow>{f.eyebrow}</Eyebrow>
          <h2 className={cx(s.display, 'mt-4 text-5xl sm:text-6xl leading-[0.98]')}>{f.title}</h2>
        </Reveal>
        <div className="mt-12 space-y-3">
          {f.faqs.map((q) => (
            <details key={q.q} className="group rounded-[24px] bg-white ring-1 ring-[var(--nh-line)] transition-shadow open:shadow-[0_12px_40px_rgb(42_10_30/0.08)]">
              <summary className="flex cursor-pointer items-center justify-between gap-4 px-6 py-5 text-lg font-semibold">
                {q.q}
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--nh-mint)] text-xl transition group-open:rotate-45 group-open:bg-[var(--nh-ink)] group-open:text-white"
                  aria-hidden
                >
                  +
                </span>
              </summary>
              <p className="-mt-1 px-6 pb-6 leading-relaxed text-[var(--nh-muted)]">{q.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Business({ locale }: { locale: string }) {
  const c = getDictionary(locale).home.commercialSection;
  const pill = 'inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold transition-transform hover:-translate-y-0.5';
  return (
    <section id="business" className="scroll-mt-24 pb-24 sm:pb-32">
      <div className="mx-auto grid max-w-7xl gap-4 px-4 sm:px-6 md:grid-cols-2">
        <Reveal className="flex flex-col justify-between rounded-[32px] bg-[var(--nh-sky)] p-8 sm:p-10">
          <div>
            <Eyebrow>{c.businessBadge}</Eyebrow>
            <h3 className={cx(s.display, 'mt-4 text-3xl sm:text-4xl')}>{c.businessTitle}</h3>
            <p className="mt-3 leading-relaxed text-[var(--nh-muted)]">{c.businessDesc}</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={BRAND.phoneHref} className={cx(pill, 'bg-[var(--nh-ink)] text-white')}>
              <Phone className="size-4" aria-hidden /> {c.businessCall}
            </a>
            <a href={`mailto:${BRAND.email}?subject=Commercial%20Cleaning%20Enquiry`} className={cx(pill, 'bg-white text-[var(--nh-ink)]')}>
              {c.businessEmail}
            </a>
          </div>
        </Reveal>
        <Reveal className="flex flex-col justify-between rounded-[32px] bg-[var(--nh-cream)] p-8 sm:p-10">
          <div>
            <Eyebrow>{c.cleanerBadge}</Eyebrow>
            <h3 className={cx(s.display, 'mt-4 text-3xl sm:text-4xl')}>{c.cleanerTitle}</h3>
            <p className="mt-3 leading-relaxed text-[var(--nh-muted)]">{c.cleanerDesc}</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/cleaner/signup" className={cx(pill, 'bg-[var(--nh-green)] text-[var(--nh-ink)]')}>
              {c.cleanerSignUp}
            </Link>
            <Link href="/cleaner/login" className={cx(pill, 'bg-white text-[var(--nh-ink)]')}>
              {c.cleanerLoginBtn}
            </Link>
          </div>
        </Reveal>
        <Reveal className="md:col-span-2 flex flex-col justify-between gap-6 rounded-[32px] bg-white p-8 ring-1 ring-[var(--nh-line)] sm:flex-row sm:items-center sm:p-10">
          <div>
            <Eyebrow>{c.staffStayBadge}</Eyebrow>
            <h3 className={cx(s.display, 'mt-4 text-3xl')}>{c.staffStayTitle}</h3>
            <p className="mt-3 leading-relaxed text-[var(--nh-muted)]">{c.staffStayDesc}</p>
          </div>
          <Link
            href={`/cleaner/login?next=${encodeURIComponent(`/${locale}/hostel/book`)}`}
            className={cx(pill, 'shrink-0 bg-[var(--nh-ink)] text-white')}
          >
            {c.staffStayBtn}
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
