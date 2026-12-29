import type { Metadata } from 'next';
import { ChatWidget } from '@/components/chat/ChatWidget';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { LanguageProvider, type Locale } from '@/lib/i18n';

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'cn' }];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  // The Chinese site installs as an app that opens in Chinese.
  return { manifest: (await params).locale === 'cn' ? '/app/cn.webmanifest' : '/app/en.webmanifest' };
}

export default async function SiteLayout({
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
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <ChatWidget />
    </LanguageProvider>
  );
}
