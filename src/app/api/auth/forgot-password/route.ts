import { after, NextResponse } from 'next/server';
import type { Role } from '@/lib/server/auth';
import { clientIp, rateLimit, readJson, route } from '@/lib/server/http';
import { requestPasswordReset } from '@/lib/server/password-reset';
import * as v from '@/lib/server/validate';

const PORTALS: readonly Role[] = ['customer', 'cleaner', 'admin'];
const HOUR = 60 * 60 * 1000;

export const POST = route(async (req) => {
  const body = await readJson(req);
  const portal = v.oneOf(body.portal, PORTALS, 'portal', 'a portal');
  const email = v.email(body.email);
  const locale = body.locale === 'cn' ? 'cn' : 'en';

  rateLimit(`forgot-ip:${clientIp(req)}`, 10, HOUR);
  rateLimit(`forgot-email:${email}`, 3, HOUR);

  // Sent after the reply, so neither delivery problems nor the time taken reveal whether the account exists.
  after(() => requestPasswordReset(email, portal, locale).catch((err) => console.error('[forgot-password]', err)));
  return NextResponse.json({ ok: true });
});
