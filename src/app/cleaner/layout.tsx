import type { Metadata } from 'next';

/** Installing from here makes a separate "Hoodie Cleaner" app that opens on this area. */
export const metadata: Metadata = {
  manifest: '/app/cleaner.webmanifest',
  appleWebApp: { capable: true, title: 'Hoodie Cleaner', statusBarStyle: 'default' },
};

export default function CleanerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
