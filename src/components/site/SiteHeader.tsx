'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Menu, Phone, User, X } from 'lucide-react';
import { BRAND } from '@/lib/config';
import { SERVICE_SEED } from '@/lib/catalog-seed';
import { servicePath } from '@/lib/service-slugs';
import type { MeResponse } from '@/lib/types';
import { api } from '@/lib/api';
import { ButtonLink } from '@/components/ui';
import { cx } from '@/components/styles';
import { InstallAppButton } from '@/components/pwa/InstallAppButton';
import { Logo } from './Logo';
import { useI18n } from '@/lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';

const HOME_FOR_ROLE = { customer: '/account', cleaner: '/cleaner', admin: '/admin' } as const;
const noopSubscribe = () => () => {};
const PILL = 'flex items-center rounded-full bg-white/90 backdrop-blur ring-1 ring-black/5 shadow-[0_4px_18px_rgb(42_10_30/0.08)] transition-shadow';
const ROUND = 'flex size-11 items-center justify-center rounded-full bg-white ring-1 ring-black/5 shadow-[0_4px_18px_rgb(42_10_30/0.08)] hover:bg-brand-tint transition';
const NAV_LINK = 'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-4 py-2 text-[0.95rem] text-muted hover:bg-brand-tint hover:text-ink transition-colors';

export function SiteHeader() {
  const { t, l } = useI18n();
  const [me, setMe] = useState<MeResponse['user']>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  useEffect(() => {
    api<MeResponse>('/api/auth/me').then(
      (r) => setMe(r.user),
      () => setMe(null),
    );
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen, mounted]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const accountHref = me ? (me.role === 'customer' ? l('/account') : HOME_FOR_ROLE[me.role]) : l('/login');
  const accountLabel = me ? t.common.myAccount : t.common.logIn;

  // Localized service titles
  const localizedServices = SERVICE_SEED.map((s) => {
    const localized = t.servicesCatalog?.[s.id];
    if (localized) {
      return { ...s, title: localized.title, short: localized.short };
    }
    return s;
  });

  return (
    <>
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2 pointer-events-none">
        <div className="pointer-events-auto mx-auto max-w-7xl flex items-center justify-between gap-2 sm:gap-3">
          <div className={cx(PILL, 'h-13 pl-1.5 pr-4')}>
            <Logo href={l('/')} />
          </div>

          <nav aria-label="Main" className={cx(PILL, 'hidden lg:flex items-center gap-0.5 p-1.5 font-medium', scrolled && 'shadow-[0_8px_30px_rgb(42_10_30/0.12)]')}>
            <div className="relative group">
              <button className={NAV_LINK} aria-haspopup="true">
                {t.common.services}{' '}
                <ChevronDown className="size-4 transition-transform group-hover:rotate-180 group-focus-within:rotate-180" aria-hidden />
              </button>
              <div className="invisible opacity-0 translate-y-1 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:visible group-focus-within:opacity-100 group-focus-within:translate-y-0 transition absolute left-0 top-full pt-3">
                <ul className="w-80 rounded-[24px] bg-white ring-1 ring-black/5 shadow-pop p-2">
                  {localizedServices.map((s) => (
                    <li key={s.id}>
                      <Link href={l(servicePath(s.id))} className="block rounded-2xl px-4 py-3 hover:bg-brand-tint">
                        <span className="block font-semibold">{s.title}</span>
                        <span className="block text-[0.9rem] text-muted">{s.short}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Link href={l('/#how-it-works')} className={NAV_LINK}>
              {t.common.howItWorks}
            </Link>
            <Link href={l('/#prices')} className={NAV_LINK}>
              {t.common.prices}
            </Link>
            <Link href={l('/#faq')} className={NAV_LINK}>
              {t.common.help}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LanguageSwitcher className="h-11 px-1 !border-0 ring-1 ring-black/5 shadow-[0_4px_18px_rgb(42_10_30/0.08)]" />
            </div>

            <Link href={accountHref} className={cx(PILL, 'hidden sm:inline-flex h-11 items-center gap-2 whitespace-nowrap px-4 font-semibold text-sm hover:bg-brand-tint')}>
              <User className="size-4" aria-hidden /> {accountLabel}
            </Link>

            <Link
              href={l('/book')}
              className="hidden sm:inline-flex h-11 items-center whitespace-nowrap rounded-full bg-ink px-5 font-semibold text-white hover:bg-black hover:-translate-y-0.5 transition"
            >
              {t.common.bookAClean}
            </Link>

            <a href={BRAND.phoneHref} className={cx(ROUND, 'sm:hidden')} aria-label={`${t.common.callUs} ${BRAND.phone}`}>
              <Phone className="size-4" aria-hidden />
            </a>

            <button
              type="button"
              className={cx(ROUND, 'lg:hidden')}
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? t.common.closeMenu : t.common.menu}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer rendered via portal */}
      {mounted &&
        menuOpen &&
        createPortal(
          <div
            className="lg:hidden fixed inset-0 z-[100] bg-page overflow-y-auto flex flex-col min-h-screen w-full"
            role="dialog"
            aria-modal="true"
            aria-label={t.common.menu}
          >
            <div className="px-4 h-18 shrink-0 flex items-center justify-between bg-page sticky top-0 z-10">
              <div onClick={() => setMenuOpen(false)}>
                <Logo href={l('/')} />
              </div>
              <div className="flex items-center gap-2">
                <LanguageSwitcher />
                <button
                  type="button"
                  className="flex size-10 items-center justify-center rounded-full border border-line hover:bg-soft transition"
                  onClick={() => setMenuOpen(false)}
                  aria-label={t.common.closeMenu}
                >
                  <X className="size-5" aria-hidden />
                </button>
              </div>
            </div>

            <nav
              className="flex-1 px-4 py-6 space-y-7"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('a, button')) {
                  setMenuOpen(false);
                }
              }}
            >
              {/* Language selection banner in mobile menu */}
              <div className="rounded-[24px] bg-white ring-1 ring-line p-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-muted uppercase tracking-wider">Language / 语言</span>
                <LanguageSwitcher variant="full" />
              </div>

              <div className="grid gap-3">
                <ButtonLink href={l('/book')} size="lg">
                  {t.common.bookAClean}
                </ButtonLink>
                <ButtonLink href={accountHref} size="lg" variant="secondary">
                  <User className="size-5" aria-hidden /> {accountLabel}
                </ButtonLink>
              </div>

              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-muted mb-2">
                  {t.common.services}
                </p>
                <ul className="divide-y divide-line">
                  {localizedServices.map((s) => (
                    <li key={s.id}>
                      <Link href={l(servicePath(s.id))} className="block py-3.5 text-base font-medium">
                        {s.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <ul className="divide-y divide-line border-t border-line">
                <li>
                  <Link href={l('/#how-it-works')} className="block py-3.5 text-base font-medium">
                    {t.common.howItWorks}
                  </Link>
                </li>
                <li>
                  <Link href={l('/#prices')} className="block py-3.5 text-base font-medium">
                    {t.common.prices}
                  </Link>
                </li>
                <li>
                  <Link href={l('/#faq')} className="block py-3.5 text-base font-medium">
                    {t.common.help}
                  </Link>
                </li>
                <li>
                  <Link href={l('/refer')} className="block py-3.5 text-base font-medium">
                    {t.common.referAFriend}
                  </Link>
                </li>
                <li>
                  <Link href={l('/#business')} className="block py-3.5 text-base font-medium">
                    {t.common.forBusinesses}
                  </Link>
                </li>
              </ul>

              <a href={BRAND.phoneHref} className="flex items-center gap-3 rounded-card bg-forest text-white p-5">
                <Phone className="size-6 text-brand" aria-hidden />
                <span>
                  <span className="block text-white/70 text-sm">{t.common.preferToTalk}</span>
                  <span className="block text-lg font-semibold">{BRAND.phone}</span>
                </span>
              </a>
            </nav>
            {/* Outside <nav>, which closes the menu on any tap and would close the install steps too. */}
            <div className="px-4 pb-8 empty:hidden">
              <InstallAppButton className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-lg font-semibold ring-1 ring-line hover:bg-brand-tint transition" />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
