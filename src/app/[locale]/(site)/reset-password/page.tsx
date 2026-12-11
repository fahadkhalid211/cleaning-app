import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResetPasswordForm } from '@/components/auth/PasswordResetForms';

// The token is in the URL, so keep it out of search engines and referrer headers.
export const metadata: Metadata = {
  title: 'Reset password',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function ResetPasswordPage() {
  return (
    <div className="bg-[radial-gradient(60%_50%_at_50%_0%,var(--color-brand-tint),transparent)] py-12 sm:py-20 px-4">
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
