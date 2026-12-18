'use client';

import Link from 'next/link';
import { Mail, Phone } from 'lucide-react';
import { BRAND } from '@/lib/config';
import { SERVICE_SEED } from '@/lib/catalog-seed';
import { servicePath } from '@/lib/service-slugs';
import { InstallAppButton } from '@/components/pwa/InstallAppButton';
import { Logo } from './Logo';
import { useI18n } from '@/lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';

export function SiteFooter() {
  const { t, l } = useI18n();

  const localizedServices = SERVICE_SEED.map((s) => {
    const title = t.servicesCatalog?.[s.id]?.title || s.title;
    return { ...s, title };
  });

  return (
    <footer className="bg-forest text-white/75 mt-auto">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-16 pb-14 grid gap-10 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="space-y-5">
          <Logo href={l('/')} tone="light" />
          <p className="max-w-sm leading-relaxed text-white/65">{t.common.footerDesc}</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={BRAND.phoneHref}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 font-semibold text-ink hover:-translate-y-0.5 transition-transform"
            >
              <Phone className="size-4" aria-hidden /> {BRAND.phone}
            </a>
            <a
              href={`mailto:${BRAND.email}`}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-medium text-white hover:bg-white/15 transition-colors"
            >
              <Mail className="size-4" aria-hidden /> {BRAND.email}
            </a>
            <InstallAppButton className="inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-medium text-white hover:bg-white/15 transition-colors" />
          </div>
          <LanguageSwitcher />
        </div>

        <FooterCol title={t.common.services}>
          {localizedServices.map((s) => (
            <FooterLink key={s.id} href={l(servicePath(s.id))}>
              {s.title}
            </FooterLink>
          ))}
        </FooterCol>

        <FooterCol title={t.common.help}>
          <FooterLink href={l('/#how-it-works')}>{t.common.howItWorks}</FooterLink>
          <FooterLink href={l('/#prices')}>{t.common.prices}</FooterLink>
          <FooterLink href={l('/#faq')}>{t.common.questions}</FooterLink>
          <FooterLink href={l('/refer')}>{t.common.referAFriend}</FooterLink>
          <FooterLink href={l('/login')}>{t.common.customerLogIn}</FooterLink>
        </FooterCol>

        <FooterCol title={t.common.ourTeam}>
          <FooterLink href="/cleaner/login">{t.common.cleanerLogin}</FooterLink>
          <FooterLink href="/admin/login">{t.common.staffAdmin}</FooterLink>
          <FooterLink href={l('/#business')}>{t.common.forBusinesses}</FooterLink>
        </FooterCol>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 text-[0.85rem] text-white/45 flex flex-col sm:flex-row gap-2 justify-between">
          <p>© {BRAND.name}. {t.common.copyright}</p>
          <p>{t.common.vatNotice}</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-4 font-sans text-sm font-semibold uppercase tracking-[0.14em] text-brand">{title}</h2>
      <ul className="space-y-2.5">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="hover:text-white transition-colors">
        {children}
      </Link>
    </li>
  );
}
