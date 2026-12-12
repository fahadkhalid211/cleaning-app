'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { MeResponse } from '@/lib/types';
import { ButtonLink } from '@/components/ui';

/** Sends people to their link: straight to the account card if logged in, otherwise via sign-up or log-in. */
export function ReferralCta({ locale }: { locale: string }) {
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    api<MeResponse>('/api/auth/me').then((r) => setLoggedIn(r.user?.role === 'customer'), () => {});
  }, []);
  const cn = locale === 'cn';
  const card = `/${locale}/account#refer`;
  const next = encodeURIComponent(card);

  return (
    <div className="mt-9 flex flex-wrap justify-center gap-3">
      <ButtonLink href={loggedIn ? card : `/${locale}/login?tab=register&next=${next}`} size="lg">
        {cn ? '获取我的链接' : 'Get my link'}
      </ButtonLink>
      {!loggedIn && (
        <ButtonLink href={`/${locale}/login?next=${next}`} size="lg" variant="secondary">
          {cn ? '我已有账户' : 'I already have an account'}
        </ButtonLink>
      )}
    </div>
  );
}
