import { Bricolage_Grotesque, Figtree } from 'next/font/google';
import { LanguageProvider, type Locale } from '@/lib/i18n';

// Preview-only fonts for the new home page design.
const display = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--nh-font-display',
  weight: ['500', '600', '700'],
  display: 'swap',
});
const body = Figtree({
  subsets: ['latin'],
  variable: '--nh-font-body',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'cn' }];
}

export default async function PreviewLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const validLocale: Locale = locale === 'cn' ? 'cn' : 'en';
  return (
    <LanguageProvider initialLocale={validLocale}>
      <div className={`${display.variable} ${body.variable} flex-1`}>{children}</div>
    </LanguageProvider>
  );
}
