import { NextResponse } from 'next/server';
import { clientIp, HttpError, rateLimit, readJson, route } from '@/lib/server/http';
import { completePasswordReset } from '@/lib/server/password-reset';
import * as v from '@/lib/server/validate';

export const POST = route(async (req) => {
  rateLimit(`reset-ip:${clientIp(req)}`, 20, 60 * 60 * 1000);
  const body = await readJson(req);
  const token = typeof body.token === 'string' ? body.token : '';
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) {
    throw new HttpError(400, 'This reset link is not valid. Please ask for a new one.');
  }
  const password = v.password(body.password);
  const role = completePasswordReset(token, password);
  return NextResponse.json({ ok: true, role });
});
