import type { Metadata } from 'next';

/** Installing from here makes a separate "Hoodie Admin" app that opens on this area. */
export const metadata: Metadata = {
  manifest: '/app/admin.webmanifest',
  appleWebApp: { capable: true, title: 'Hoodie Admin', statusBarStyle: 'default' },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
