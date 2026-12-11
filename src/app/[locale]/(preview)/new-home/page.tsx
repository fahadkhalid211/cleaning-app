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
import { ComparePhones, Reveal, RotatingWord, ScrollProgress, TopNav, WeekCarousel } from '@/components/newhome/Interactive';

export const metadata: Metadata = {
  title: 'New home page (preview)',
  robots: { index: false, follow: false },
};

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

export default async function NewHomePreview({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw === 'cn' ? 'cn' : 'en';
  const l = (p: string) => `/${locale}${p}`;
  const links = [
    { href: l(servicePath('regular')), label: 'Services' },
    { href: l('/book'), label: 'Prices' },
    { href: l('/#faq'), label: 'Help' },
  ];

  return (
    <div className={s.root}>
      <ScrollProgress />
      <TopNav locale={locale} links={links} />

      {/* ---------- Hero ---------- */}
      <section className="relative flex min-h-[100svh] flex-col items-center justify-center px-4 pt-28 pb-14 text-center">
        <h1 className={cx(s.display, 'text-[3.4rem] leading-[0.95] sm:text-[5.5rem] lg:text-[6.8rem]')}>
          <span className="inline-block text-[0.55em]">
            <Sticker tilt={-3}>Just book.</Sticker>
          </span>
          <br />
          Your home, <Sticker green tilt={-2} late>spotless</Sticker>.
        </h1>
        <Reveal delay={250}>
          <p className="mx-auto mt-7 max-w-xl text-lg sm:text-xl text-[var(--nh-muted)] leading-relaxed">
            Vetted, insured London cleaners at a fixed price. Tell us about your home, pick a time, and we handle the rest.
          </p>
        </Reveal>
        <Reveal delay={400}>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link
              href={l('/book')}
              className="group inline-flex items-center gap-4 rounded-full bg-[var(--nh-green)] py-2 pl-6 pr-2 text-lg font-medium shadow-[0_10px_30px_-10px_rgb(23_217_130/0.8)] transition-transform hover:-translate-y-0.5"
            >
              Book a clean
              <span className="flex size-10 items-center justify-center rounded-full bg-[var(--nh-ink)] text-[var(--nh-green)] transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="size-5" aria-hidden />
              </span>
            </Link>
            <a
              href="#compare"
              className="group inline-flex items-center gap-4 rounded-full border-2 border-[var(--nh-ink)] bg-white py-1.5 pl-6 pr-1.5 text-lg font-medium transition-transform hover:-translate-y-0.5"
            >
              See how it works
              <span className="flex size-10 items-center justify-center rounded-full bg-[var(--nh-ink)] text-[var(--nh-green)]">
                <Play className="size-4 fill-current" aria-hidden />
              </span>
            </a>
          </div>
        </Reveal>
        <Reveal delay={550} className="mt-14">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <span className="inline-flex items-center gap-3 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-[0_4px_18px_rgb(4_41_27/0.08)]">
              <span className="flex -space-x-2" aria-hidden>
                {['#ffd7a8', '#bfe6d3', '#c9d8ff', '#ffc9c0'].map((c) => (
                  <span key={c} className="size-8 rounded-full ring-2 ring-white" style={{ background: c }} />
                ))}
              </span>
              <span className="text-[0.95rem] font-medium">
                <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label="Rated 5 stars">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} className="size-3.5 fill-current" aria-hidden />
                  ))}
                </span>{' '}
                Loved by London homes
              </span>
            </span>
            <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-[0.95rem] text-[var(--nh-muted)]">
              {['Fixed price before you book', 'Pay after the clean', 'Free re-clean within 72h'].map((t) => (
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
      <BeforeAfter />

      {/* ---------- What you can hand over ---------- */}
      <section className="py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <Eyebrow>What you can hand over</Eyebrow>
            <h2 className={cx(s.display, 'mt-4 max-w-3xl text-5xl sm:text-7xl leading-[0.98]')}>
              Hand us the mess, not the to-do list.
            </h2>
            <p className="mt-6 max-w-2xl text-lg text-[var(--nh-muted)]">
              From a weekly tidy to a full move-out clean. You tell us what you need. We send the right cleaner, with the right time booked.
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
            <Eyebrow>Quote forms vs {BRAND.name}</Eyebrow>
            <h2 className={cx(s.display, 'mt-4 text-5xl sm:text-7xl leading-[0.98]')}>
              Others send a quote.
              <br />
              <span className="text-[var(--nh-green-deep)]">{BRAND.name} books the clean.</span>
            </h2>
          </Reveal>
          <div className="mt-12">
            <ComparePhones
              cases={[
                {
                  tab: 'Regular clean',
                  ask: '2 bed flat in Islington, every Friday morning',
                  otherReply: 'Thanks for your enquiry! A member of our team will get back to you with a quote within 2–3 working days.',
                  otherNote: 'You still have to chase it yourself.',
                  working: 'Finding a free cleaner…',
                  done: 'Fridays at 9:00, about 3.5 hours. Same cleaner each week where possible.',
                  seconds: 41,
                },
                {
                  tab: 'End of tenancy',
                  ask: 'Moving out Saturday, 3 bed house',
                  otherReply: 'We will need to arrange a survey visit before we can price this job.',
                  otherNote: 'Survey slots available next week.',
                  working: 'Checking Saturday…',
                  done: 'Saturday 8:00, two cleaners, fixed price shown before you confirmed.',
                  seconds: 52,
                },
                {
                  tab: 'Ironing',
                  ask: 'Add 2 hours of ironing to my clean',
                  otherReply: 'Ironing is a separate service. Please fill in our ironing form.',
                  otherNote: 'Another form, another wait.',
                  working: 'Adding it to your booking…',
                  done: '2 hours of ironing added. Your new total is shown before you pay.',
                  seconds: 18,
                },
                {
                  tab: 'Airbnb turnover',
                  ask: 'Guests leave 11am Sunday, next ones at 3pm',
                  otherReply: 'Please email us your calendar and we will see what we can do.',
                  otherNote: 'No promise on timing.',
                  working: 'Fitting it between guests…',
                  done: 'Sunday 11:30, beds made and bathrooms reset before 3pm check-in.',
                  seconds: 37,
                },
              ]}
            />
          </div>
        </div>
      </section>

      {/* ---------- A week with Hoodie ---------- */}
      <section className="py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <Eyebrow>A week with {BRAND.name}</Eyebrow>
            <h2 className={cx(s.display, 'mt-4 max-w-3xl pr-28 text-5xl sm:text-7xl leading-[0.98]')}>
              A whole week of chores, gone before the weekend.
            </h2>
          </Reveal>
        </div>
        <div className="mt-24">
          <WeekCarousel
            items={[
              {
                time: 'Mon',
                title: 'Weekly reset',
                tag: '0 scrubbing',
                win: 'Floors, kitchen, bathroom',
                ask: 'Same as last week please',
                reply: 'Booked. Your usual cleaner, 9:00 till 12:00.',
                tone: 'bg-[var(--nh-cream)]',
                icon: <Sparkles className="size-6" aria-hidden />,
              },
              {
                time: 'Tue',
                title: 'Ironing pile',
                tag: '2 hours',
                win: 'Shirts pressed and hung',
                ask: 'Add 2 hours of ironing',
                reply: 'Added. Your price updated before you confirmed.',
                tone: 'bg-[var(--nh-sky)]',
                icon: <Shirt className="size-6" aria-hidden />,
              },
              {
                time: 'Wed',
                title: 'Windows',
                tag: 'Priced per window',
                win: 'Glass, frames and sills',
                ask: 'Inside windows, 12 of them',
                reply: '12 windows added. No guessing, you pay per window.',
                tone: 'bg-[var(--nh-mint)]',
                icon: <Wind className="size-6" aria-hidden />,
              },
              {
                time: 'Thu',
                title: 'Key handover',
                tag: 'You stay at work',
                win: 'Key safe or concierge',
                ask: 'I won’t be home, key is with the concierge',
                reply: 'Noted. Only your cleaner and our team can see it.',
                tone: 'bg-[var(--nh-lilac)]',
                icon: <KeyRound className="size-6" aria-hidden />,
              },
              {
                time: 'Fri',
                title: 'Guests coming',
                tag: 'Deep clean',
                win: 'Oven and fridge inside',
                ask: 'Deep clean before my parents visit',
                reply: 'Friday 10:00 with oven and fridge. All set.',
                tone: 'bg-[var(--nh-blush)]',
                icon: <Coffee className="size-6" aria-hidden />,
              },
              {
                time: 'Sat',
                title: 'Moving out',
                tag: 'Deposit-ready',
                win: 'End of tenancy clean',
                ask: 'Move-out clean, 2 bed flat',
                reply: 'Saturday 8:00. Free re-clean if the agent flags anything within 72h.',
                tone: 'bg-[var(--nh-cream)]',
                icon: <Truck className="size-6" aria-hidden />,
              },
              {
                time: 'Sun',
                title: 'Change of plan',
                tag: '10 seconds',
                win: 'Move or cancel online',
                ask: 'Can we do next week instead?',
                reply: 'Moved to next Monday. Free up to 24h before.',
                tone: 'bg-[var(--nh-sky)]',
                icon: <CalendarClock className="size-6" aria-hidden />,
              },
            ]}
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
            <Eyebrow>Why you can trust us</Eyebrow>
            <h2 className={cx(s.display, 'mt-4 max-w-3xl text-5xl sm:text-7xl leading-[0.98]')}>Less cleaning. More living. Every week.</h2>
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
                      <p className="font-semibold">Real people, real phone line</p>
                      <p className="text-sm text-[var(--nh-green)]">{BRAND.phone}</p>
                    </div>
                  </div>
                  <svg viewBox="0 0 300 40" className="mt-4 w-full" aria-hidden>
                    <path className={s.wave} d="M0 20 Q 15 2 30 20 T 60 20 T 90 20 T 120 20 T 150 20 T 180 20 T 210 20 T 240 20 T 270 20 T 300 20" fill="none" stroke="var(--nh-green)" strokeWidth="3" />
                  </svg>
                  <p className="mt-3 text-sm text-white/75">“Hi, I’d like to move Friday’s clean to the afternoon…” “Done, 1pm works. You’ll get an email now.”</p>
                </div>
                <h3 className={cx(s.display, 'mt-auto pt-10 text-3xl sm:text-4xl')}>Skip the back-and-forth.</h3>
                <p className="mt-3 text-lg text-[var(--nh-muted)]">Book, move or cancel online in seconds. Prefer to talk? Call us and a real person sorts it.</p>
              </article>
            </Reveal>
            <Reveal delay={120} className="h-full">
              <article className={cx(s.lift, 'flex h-full flex-col rounded-[32px] bg-[var(--nh-mint)] p-7 sm:p-9')}>
                <div className="flex justify-center py-4">
                  <span className={cx(s.float, 'flex size-36 items-center justify-center rounded-[40px] bg-[var(--nh-green)] shadow-[0_20px_50px_-15px_rgb(11_143_85/0.7)]')}>
                    <ShieldCheck className="size-20" strokeWidth={1.6} aria-hidden />
                  </span>
                </div>
                <h3 className={cx(s.display, 'mt-auto pt-8 text-3xl sm:text-4xl')}>Peace of mind, built in.</h3>
                <ul className="mt-5 space-y-3 text-lg">
                  {[
                    'Every cleaner interviewed in person and reference-checked',
                    'Insured while working in your home',
                    'No card needed to book. Pay after the clean',
                  ].map((t) => (
                    <li key={t} className="flex gap-3">
                      <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--nh-green)]">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-wrap gap-2">
                  {['Vetted', 'Insured', 'Secure payments', '72h re-clean'].map((b) => (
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
                    { i: <RefreshCcw className="size-5" aria-hidden />, t: 'Free re-clean' },
                    { i: <CalendarClock className="size-5" aria-hidden />, t: 'Change up to 24h before' },
                    { i: <BadgeCheck className="size-5" aria-hidden />, t: 'Fixed price' },
                    { i: <Lock className="size-5" aria-hidden />, t: 'No card to book' },
                  ].map((x) => (
                    <span key={x.t} className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 font-medium shadow-sm">
                      {x.i} {x.t}
                    </span>
                  ))}
                </div>
                <h3 className={cx(s.display, 'mt-auto pt-8 text-3xl sm:text-4xl')}>Zero risk to try it.</h3>
                <p className="mt-3 text-lg text-[var(--nh-muted)]">
                  Not happy with something? Tell us within 72 hours and we come back to re-clean it, free.
                </p>
              </article>
            </Reveal>
            <Reveal delay={120} className="h-full">
              <article className="flex h-full flex-col justify-between rounded-[32px] bg-white p-7 sm:p-9 ring-1 ring-[var(--nh-line)]">
                <p className={cx(s.display, 'text-3xl sm:text-4xl leading-tight')}>
                  “I know exactly who is coming and what it costs. Moving a booking takes ten seconds.”
                </p>
                <div className="mt-10 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-12 items-center justify-center rounded-full bg-[var(--nh-green)] font-semibold">P</span>
                    <div>
                      <p className="font-semibold">Priya</p>
                      <p className="text-sm text-[var(--nh-muted)]">Fortnightly clean, Hackney</p>
                    </div>
                  </div>
                  <span className="inline-flex text-amber-500" aria-label="Rated 5 stars">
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

      {/* ---------- Closing: dark forest ---------- */}
      <section className="relative bg-[var(--nh-forest)] pt-20 pb-10 text-white">
        <div className="space-y-3">
          <ChipRow
            items={[
              'Weekly clean, Fridays 9am',
              'Deep clean before guests',
              'End of tenancy on Saturday',
              'Inside the oven too',
              '2 hours of ironing',
              'Airbnb between check-ins',
            ]}
          />
          <ChipRow
            reverse
            items={[
              '12 inside windows',
              'Key is with the concierge',
              'After the builders left',
              'Same cleaner as last time',
              'Eco products please',
              'Move my clean to Monday',
            ]}
          />
        </div>
        <div className="mx-auto max-w-4xl px-4 pt-24 pb-24 text-center">
          <Reveal>
            <h2 className={cx(s.display, 'text-6xl sm:text-8xl leading-[0.95]')}>
              Just book.
              <br />
              Your home,{' '}
              <span className={cx(s.sticker, s.stickerGreen, 'text-[var(--nh-ink)] !border-white !shadow-[0_0.09em_0_#fff]')}>spotless</span>.
            </h2>
            <p className="mx-auto mt-7 max-w-lg text-lg text-white/70">
              Vetted, insured cleaners across London. See your exact price in under a minute.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link href={l('/book')} className="inline-flex h-14 items-center gap-3 rounded-full bg-[var(--nh-green)] px-7 text-lg font-semibold text-[var(--nh-ink)] hover:-translate-y-0.5 transition-transform">
                Book a clean <ArrowRight className="size-5" aria-hidden />
              </Link>
              <a href={BRAND.phoneHref} className="inline-flex h-14 items-center gap-3 rounded-full bg-white px-7 text-lg font-semibold text-[var(--nh-ink)] hover:-translate-y-0.5 transition-transform">
                <Phone className="size-5" aria-hidden /> {BRAND.phone}
              </a>
            </div>
          </Reveal>
        </div>
        <footer className="mx-auto max-w-7xl border-t border-white/10 px-4 sm:px-6 pt-12">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <p className={cx(s.display, 'text-3xl')}>{BRAND.name}</p>
              <p className="mt-3 max-w-xs text-white/60">Home and Airbnb cleaning across London, booked online in minutes.</p>
            </div>
            {[
              {
                h: 'Services',
                items: [
                  ['Regular cleaning', l(servicePath('regular'))],
                  ['Deep cleaning', l(servicePath('deep'))],
                  ['End of tenancy', l(servicePath('end_of_tenancy'))],
                  ['Airbnb turnover', l(servicePath('airbnb'))],
                  ['After builders', l(servicePath('after_builders'))],
                ],
              },
              {
                h: 'Company',
                items: [
                  ['Book a clean', l('/book')],
                  ['Log in', l('/login')],
                  ['Work with us', '/cleaner/signup'],
                ],
              },
              {
                h: 'Contact',
                items: [
                  [BRAND.phone, BRAND.phoneHref],
                  [BRAND.email, `mailto:${BRAND.email}`],
                ],
              },
            ].map((col) => (
              <div key={col.h}>
                <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--nh-green)]">{col.h}</p>
                <ul className="mt-4 space-y-2.5">
                  {col.items.map(([t, h]) => (
                    <li key={t}>
                      <a href={h} className="text-white/75 hover:text-white">
                        {t}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-12 text-sm text-white/40">© {BRAND.name}. All rights reserved.</p>
        </footer>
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

async function ServiceBento({ locale }: { locale: string }) {
  await connection();
  const { services } = getCatalog();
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
                  from {formatMoney(sv.hourlyRate)}/hr
                </span>
              </div>
              <h3 className={cx(s.display, 'mt-auto pt-10 text-3xl sm:text-4xl')}>{sv.title}</h3>
              <p className="mt-2 text-[var(--nh-muted)]">{sv.short}</p>
              <span className="mt-5 inline-flex items-center gap-2 font-semibold">
                See details <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </span>
            </Link>
          </Reveal>
        );
      })}
    </ul>
  );
}

async function Pricing({ locale }: { locale: string }) {
  await connection();
  const { services } = getCatalog();
  const by = (id: string) => services.find((x) => x.id === id);
  const regular = by('regular') ?? services[0];
  const deep = by('deep');
  const eot = by('end_of_tenancy');
  const cards = [
    {
      no: 'No. 001',
      name: 'Doing it yourself',
      price: 'Your weekend',
      sub: 'Hours of scrubbing, every week.',
      bad: true,
      points: ['Lose 3–4 hours of your weekend', 'Buy and store your own products', 'No one to fix what was missed', 'Ironing pile keeps growing', 'Deposit at risk when you move out'],
    },
    {
      no: 'No. 002',
      name: regular?.title ?? 'Regular cleaning',
      price: regular ? `${formatMoney(regular.hourlyRate)}/hr` : '',
      sub: 'Weekly or fortnightly, same cleaner where possible.',
      popular: true,
      points: ['Fixed price before you book', 'Vetted and insured cleaner', 'Regular discount on repeat cleans', 'Add ironing by the hour, windows per window', 'Pay after the clean'],
      cta: { label: 'Book a clean', href: `/${locale}/book?service=regular` },
    },
    {
      no: 'No. 003',
      name: 'Deep & move-out',
      price: deep ? `from ${formatMoney(deep.hourlyRate)}/hr` : 'Ask us',
      sub: 'Top-to-bottom cleans and end of tenancy.',
      points: [
        'Everything in regular cleaning',
        'Inside oven, fridge and cupboards',
        eot ? `End of tenancy from ${formatMoney(eot.hourlyRate)}/hr` : 'End of tenancy cleans',
        'Free re-clean within 72 hours',
        'After-builders and Airbnb too',
      ],
      cta: { label: 'Get a price', href: `/${locale}/book?service=deep` },
    },
  ];
  return (
    <section className="relative overflow-hidden bg-[var(--nh-green)] py-24 sm:py-32">
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-40" viewBox="0 0 1200 900" preserveAspectRatio="none" aria-hidden>
        <path d="M-50 220 C 250 80, 520 420, 820 260 S 1150 120, 1260 300" fill="none" stroke="var(--nh-ink)" strokeWidth="1.2" />
        <path d="M-50 700 C 300 520, 600 860, 900 640 S 1150 560, 1260 720" fill="none" stroke="var(--nh-ink)" strokeWidth="1.2" />
      </svg>
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="text-center">
          <span className="inline-block rounded-full bg-[var(--nh-ink)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--nh-green)]">Pricing</span>
          <h2 className={cx(s.display, 'mx-auto mt-5 max-w-3xl text-5xl sm:text-7xl leading-[0.98]')}>Your weekend back, at a fixed price.</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-[var(--nh-ink)]/75">
            No quotes, no surveys, no surprises. You see the exact total before you book.
          </p>
        </Reveal>
        <ul className="mt-14 grid gap-5 lg:grid-cols-3 lg:items-stretch">
          {cards.map((c, n) => (
            <Reveal as="li" key={c.no} delay={n * 110} className={cx('relative', c.popular && 'lg:-mt-4 lg:mb-[-1rem]')}>
              {c.popular && (
                <span className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[var(--nh-ink)] px-3 py-1 text-sm font-semibold text-white">
                  Most popular!
                </span>
              )}
              <article
                className={cx(
                  s.lift,
                  'flex h-full flex-col rounded-[28px] p-7',
                  c.popular ? 'bg-[#d9ff5a] ring-2 ring-[var(--nh-ink)]' : c.bad ? 'bg-white/45' : 'bg-white/80',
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

const DIY = [
  { t: 'Weekly clean', d: 'Your whole Saturday morning, gone' },
  { t: 'Ironing pile', d: 'Growing in the corner since Sunday' },
  { t: 'Oven', d: 'You keep meaning to get to it' },
  { t: 'Finding a cleaner', d: 'Three quote forms, no replies' },
  { t: 'Moving out', d: 'Worried about the deposit' },
  { t: 'Airbnb changeover', d: 'Rushing between guests' },
];
const WITH = [
  { t: 'Weekly clean', d: 'Booked once, repeats on its own' },
  { t: 'Ironing pile', d: 'Two hours added to your clean' },
  { t: 'Oven', d: 'Racks soaked, door glass clean' },
  { t: 'Finding a cleaner', d: 'Vetted and booked in two minutes' },
  { t: 'Moving out', d: 'Agent-ready, with a 72h re-clean promise' },
  { t: 'Airbnb changeover', d: 'Done before the next check-in' },
];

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

function BeforeAfter() {
  const col = 'relative h-[460px] sm:h-[520px] overflow-hidden rounded-[36px] p-4 pt-14';
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr_1fr]">
        <Reveal className="order-2 lg:order-1">
          <div className={cx(col, 'bg-[#eef3f1]')}>
            <span className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-wide text-[var(--nh-muted)]">
              Doing it yourself
            </span>
            <div className={cx(s.feedMask, 'h-full')}>
              <ul className={cx(s.feedSlow, 'space-y-3')}>
                {[...DIY, ...DIY].map((x, i) => (
                  <FeedCard key={i} n={i} {...x} />
                ))}
              </ul>
            </div>
          </div>
        </Reveal>

        <Reveal className="order-1 lg:order-2 text-center">
          <span className="inline-block rounded-full bg-[var(--nh-mint)] px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--nh-green-deep)]">
            The same week, with {BRAND.name}
          </span>
          <h2 className={cx(s.display, 'mt-5 text-4xl sm:text-5xl leading-[1.02]')}>
            Same week. A lot less
            <br />
            <RotatingWord
              className="text-[var(--nh-green-deep)]"
              words={['scrubbing.', 'ironing.', 'chasing quotes.', 'deposit worry.', 'rushing.', 'guilt.']}
            />
          </h2>
          <a
            href="#compare"
            className="mt-8 inline-flex size-14 items-center justify-center rounded-full bg-[var(--nh-ink)] text-[var(--nh-green)] shadow-[0_0_0_8px_rgb(23_217_130/0.18)] transition-transform hover:scale-105"
            aria-label="See how it works"
          >
            <ArrowRight className="size-6" aria-hidden />
          </a>
        </Reveal>

        <Reveal className="order-3" delay={150}>
          <div className={cx(col, 'bg-[var(--nh-forest)] shadow-[0_30px_60px_-25px_rgb(6_42_28/0.6)]')}>
            <span className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full bg-[var(--nh-green)] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[var(--nh-ink)]">
              With {BRAND.name}
            </span>
            <div className={cx(s.feedMask, 'h-full')}>
              <ul className={cx(s.feed, 'space-y-3')}>
                {[...WITH, ...WITH].map((x, i) => (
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
