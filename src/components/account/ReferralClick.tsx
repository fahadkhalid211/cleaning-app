'use client';

import { useEffect } from 'react';
import { api } from '@/lib/api';

/** Tells the server a referral link was opened. Renders nothing; a failure never affects the visitor. */
export function ReferralClick({ code }: { code: string }) {
  useEffect(() => {
    api('/api/referrals/click', { method: 'POST', body: { code } }).catch(() => {});
  }, [code]);
  return null;
}
