import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { clientIp, rateLimit, route } from '@/lib/server/http';
import { checkCode, REASON_TEXT } from '@/lib/server/referrals';

/** Lets the booking page show "£10 off from Priya" before the booking is made. The booking itself re-checks everything. */
export const GET = route(async (req) => {
  rateLimit(`refcheck:${clientIp(req)}`, 30, 10 * 60 * 1000);
  const user = await getSessionUser();
  const res = checkCode(getDb(), new URL(req.url).searchParams.get('code'), user?.role === 'customer' ? user.id : null);
  return NextResponse.json(res.valid ? res : { valid: false, reason: res.reason, message: REASON_TEXT[res.reason] });
});
