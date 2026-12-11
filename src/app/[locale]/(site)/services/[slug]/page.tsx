import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Check,
  ChevronRight,
  Clock,
  Phone,
  ShieldCheck,
  Star,
  Wallet,
} from 'lucide-react';
import { BRAND, formatMoney } from '@/lib/config';
import { ADDON_UNITS, isCounted } from '@/lib/types';
import { SERVICE_SEED } from '@/lib/catalog-seed';
import { getCatalog } from '@/lib/server/catalog';
import { getDictionary, type Locale } from '@/lib/i18n';
import { getServicePageCopy } from '@/lib/i18n/service-pages';
import { SERVICE_SLUGS, serviceForSlug, servicePath, type ServiceId } from '@/lib/service-slugs';
import { ServiceIcon } from '@/components/ServiceIcon';
import { buttonClass } from '@/components/styles';

type Params = Promise<{ locale: string; slug: string }>;

export function generateStaticParams() {
  return ['en', 'cn'].flatMap((locale) => Object.values(SERVICE_SLUGS).map((slug) => ({ locale, slug })));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const id = serviceForSlug(slug);
  if (!id) return {};
  const valid: Locale = locale === 'cn' ? 'cn' : 'en';
  const { copy } = getServicePageCopy(valid, id);
  const path = `/services/${slug}`;
  return {
    title: copy.metaTitle,
    description: copy.metaDesc,
    alternates: {
      canonical: `${BRAND.url}/${valid}${path}`,
      languages: { en: `${BRAND.url}/en${path}`, 'zh-CN': `${BRAND.url}/cn${path}` },
    },
    openGraph: {
      title: copy.metaTitle,
      description: copy.metaDesc,
      url: `${BRAND.url}/${valid}${path}`,
      locale: valid === 'cn' ? 'zh_CN' : 'en_GB',
    },
  };
}

export default async function ServicePage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  const id = serviceForSlug(slug);
  if (!id) notFound();
  const valid: Locale = locale === 'cn' ? 'cn' : 'en';

  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <ServicePageBody locale={valid} id={id} />
    </Suspense>
  );
}

async function ServicePageBody({ locale, id }: { locale: Locale; id: ServiceId }) {
  // Live prices from the catalogue (the admin can change them), seed as fallback.
  await connection();
  const { services, addons } = getCatalog();
  const seed = SERVICE_SEED.find((s) => s.id === id)!;
  const live = services.find((s) => s.id === id);
  const service = live ?? { ...seed, active: true };

  const dict = getDictionary(locale);
  const { ui, copy } = getServicePageCopy(locale, id);
  const title = dict.servicesCatalog[id]?.title ?? service.title;
  const price = formatMoney(service.hourlyRate);
  const bookHref = `/${locale}/book?service=${id}`;
  const others = SERVICE_SEED.filter((s) => s.id !== id);
  const loveIcons = [ShieldCheck, CalendarClock, Wallet];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: title,
    serviceType: title,
    description: copy.metaDesc,
    areaServed: { '@type': 'City', name: 'London' },
    provider: { '@id': `${BRAND.url}/#business` },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'GBP',
      priceSpecification: { '@type': 'UnitPriceSpecification', price: service.hourlyRate, priceCurrency: 'GBP', unitText: 'HOUR' },
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <section className="bg-[radial-gradient(ellipse_at_top_right,var(--color-brand-tint),transparent_60%),linear-gradient(180deg,#fff,var(--color-soft))]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 pb-16 lg:pb-24">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
            <Link href={`/${locale}`} className="hover:text-ink">{ui.breadcrumbHome}</Link>
            <ChevronRight className="size-3.5" aria-hidden />
            <Link href={`/${locale}#prices`} className="hover:text-ink">{ui.breadcrumbServices}</Link>
            <ChevronRight className="size-3.5" aria-hidden />
            <span className="text-ink font-medium">{title}</span>
          </nav>

          <div className="mt-10 grid lg:grid-cols-[1.1fr_0.9fr] gap-12 items-center">
            <div>
              <span className="flex size-16 items-center justify-center rounded-2xl bg-brand-tint text-brand-strong">
                <ServiceIcon name={service.icon} className="size-8" />
              </span>
              <h1 className="mt-6 text-5xl sm:text-6xl lg:text-7xl font-bold leading-[1.02]">{title}</h1>
              <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold">
                <span className="flex" aria-label="5 out of 5 stars">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="size-4 fill-amber-400 text-amber-400" aria-hidden />
                  ))}
                </span>
                {ui.rating}
              </p>
              <p className="mt-6 text-xl text-muted leading-relaxed max-w-xl">{copy.tagline}</p>

              <p className="mt-6 text-3xl font-bold">{ui.fromPerHour(price)}</p>
              <ul className="mt-4 space-y-2">
                {copy.points.map((p) => (
                  <li key={p} className="flex items-center gap-2.5 text-lg">
                    <Check className="size-5 text-brand-strong" strokeWidth={3} aria-hidden /> {p}
                  </li>
                ))}
                <li className="flex items-center gap-2.5 text-lg">
                  <Clock className="size-5 text-brand-strong" aria-hidden /> {ui.minHours(service.minHours)}
                </li>
              </ul>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Link href={bookHref} className={buttonClass('primary', 'lg')}>
                  {ui.bookCta} <ArrowRight className="size-5" aria-hidden />
                </Link>
                <a href={BRAND.phoneHref} className={buttonClass('secondary', 'lg', 'border-transparent shadow-card')}>
                  <Phone className="size-5" aria-hidden /> {BRAND.phone}
                </a>
              </div>
            </div>

            {/* Included at a glance */}
            <div className="rounded-[2rem] bg-white p-7 sm:p-9 shadow-pop">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-strong">{ui.includedTitle}</p>
              <ul className="mt-5 space-y-3.5">
                {copy.included.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden />
                    </span>
                    <span className="text-[1.05rem]">{item}</span>
                  </li>
                ))}
              </ul>
              <Link href={bookHref} className={buttonClass('dark', 'md', 'mt-8 w-full')}>
                {ui.bookCta} · {ui.fromPerHour(price)}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* You're going to love us */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-4xl sm:text-5xl font-bold">{ui.loveTitle}</h2>
          <ul className="mt-10 grid md:grid-cols-3 gap-6">
            {ui.love.map((l, i) => {
              const Icon = loveIcons[i % loveIcons.length];
              return (
                <li key={l.title} className="rounded-card border border-line p-8">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--color-brand),#c2365f)] text-white">
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <h3 className="mt-5 text-2xl font-bold">{l.title}</h3>
                  <p className="mt-2 text-muted leading-relaxed">{l.text}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Other services */}
      <section className="pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-3xl sm:text-4xl font-bold">{ui.otherTitle}</h2>
          <ul className="mt-8 flex flex-wrap gap-3">
            {others.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/${locale}${servicePath(s.id)}`}
                  className="inline-flex items-center gap-2.5 rounded-full border-2 border-line bg-white px-5 py-3 font-semibold transition hover:border-ink"
                >
                  <ServiceIcon name={s.icon} className="size-5 text-brand-strong" />
                  {dict.servicesCatalog[s.id]?.title ?? s.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Reviews */}
      <section className="py-20 bg-soft">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-4xl sm:text-5xl font-bold">{ui.reviewsTitle}</h2>
          <ul className="mt-10 grid md:grid-cols-3 gap-6">
            {dict.home.reviewsSection.reviews.map((r) => (
              <li key={r.name} className="rounded-card bg-white p-8 flex flex-col">
                <div className="flex" aria-label="5 out of 5 stars">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="size-5 fill-amber-400 text-amber-400" aria-hidden />
                  ))}
                </div>
                <h3 className="mt-4 text-xl font-bold">{r.title}</h3>
                <p className="mt-2 text-muted leading-relaxed flex-1">{r.text}</p>
                <p className="mt-6 font-semibold">{r.name}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Everything you need to know */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-16">
          <div>
            <h2 className="text-3xl sm:text-4xl font-bold">{ui.idealForTitle}</h2>
            <ul className="mt-6 flex flex-wrap gap-3">
              {copy.idealFor.map((x) => (
                <li key={x} className="inline-flex items-center gap-2 rounded-full bg-brand-tint px-4 py-2 font-medium">
                  <BadgeCheck className="size-4 text-brand-strong" aria-hidden /> {x}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-3xl sm:text-4xl font-bold">{ui.hoursTitle}</h2>
            <p className="mt-3 text-lg text-muted">{ui.hoursSub}</p>
            <dl className="mt-6 divide-y divide-line rounded-card border border-line">
              {copy.hoursGuide.map((g) => (
                <div key={g.size} className="flex items-center justify-between gap-4 px-6 py-4">
                  <dt className="font-medium">{g.size}</dt>
                  <dd className="font-bold">{g.hours}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h2 className="text-3xl sm:text-4xl font-bold">{ui.priceTitle}</h2>
            <p className="mt-3 text-lg text-muted leading-relaxed">{ui.priceText(price, service.minHours)}</p>
            {addons.length > 0 && (
              <div className="mt-6 rounded-card bg-ink text-white p-7">
                <p className="font-bold text-lg">{ui.extrasTitle}</p>
                <ul className="mt-3 grid sm:grid-cols-2 gap-x-8">
                  {addons.slice(0, 6).map((a) => (
                    <li key={a.id} className="flex justify-between gap-4 border-b border-white/10 py-2.5">
                      <span className="text-white/80">{dict.addonsCatalog[a.id]?.name ?? a.name}</span>
                      <span className="font-semibold">{formatMoney(a.price)}
                {isCounted(a.unit) && ADDON_UNITS[a.unit][locale === 'cn' ? 'cn' : 'en'].per}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-3xl sm:text-4xl font-bold">{ui.howTitle}</h2>
            <ol className="mt-6 space-y-4">
              {ui.howSteps.map((step, i) => (
                <li key={step} className="flex items-start gap-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-white font-bold">
                    {i + 1}
                  </span>
                  <span className="pt-1.5 text-lg">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h2 className="text-3xl sm:text-4xl font-bold">{ui.faqTitle}</h2>
            <div className="mt-6 space-y-3">
              {copy.faqs.map((f) => (
                <details key={f.q} className="group rounded-3xl border-2 border-line bg-white transition-colors open:border-ink">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 px-6 py-5 text-lg font-bold">
                    {f.q}
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-soft text-xl transition group-open:rotate-45 group-open:bg-ink group-open:text-white"
                      aria-hidden
                    >
                      +
                    </span>
                  </summary>
                  <p className="px-6 pb-6 -mt-1 text-muted leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="px-4 sm:px-6 pb-24">
        <div className="mx-auto max-w-5xl rounded-[2rem] bg-[linear-gradient(120deg,var(--color-brand-strong),#c2365f)] px-6 py-14 sm:px-14 text-center text-white">
          <h2 className="text-4xl sm:text-5xl font-bold">{ui.ctaTitle}</h2>
          <p className="mt-3 text-lg text-white/90">{ui.ctaSub}</p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
            <Link href={bookHref} className={buttonClass('dark', 'lg')}>
              {ui.bookCta} · {title}
            </Link>
            <a href={BRAND.phoneHref} className={buttonClass('secondary', 'lg', 'border-transparent')}>
              <Phone className="size-5" aria-hidden /> {BRAND.phone}
            </a>
          </div>
        </div>
      </section>

      {/* Mobile book bar */}
      <div className="sm:hidden sticky bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur p-3 flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted truncate">{title}</p>
          <p className="font-bold">{ui.fromPerHour(price)}</p>
        </div>
        <Link href={bookHref} className={buttonClass('primary', 'md')}>
          {ui.bookCta}
        </Link>
      </div>
    </>
  );
}
