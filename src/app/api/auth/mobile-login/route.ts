import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';
import { startTokenSession, type Role } from '@/lib/server/auth';
import { clearRateLimit, clientIp, HttpError, rateLimit, readJson, route } from '@/lib/server/http';
import { DUMMY_HASH, verifyPassword } from '@/lib/server/passwords';
import * as v from '@/lib/server/validate';

const WINDOW = 15 * 60 * 1000;

/** Staff app sign-in. Same accounts and passwords as the website's staff login; returns a token. */
export const POST = route(async (req) => {
  const body = await readJson(req);
  const email = v.email(body.email);
  const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';

  rateLimit(`login-ip:${clientIp(req)}`, 30, WINDOW);
  const emailKey = `login-email:cleaner:${email}`;
  rateLimit(emailKey, 6, WINDOW);

  const user = getDb()
    .prepare('SELECT id, role, name, email, phone, password_hash, active FROM users WHERE email = ?')
    .get(email) as { id: number; role: Role; name: string; email: string; phone: string; password_hash: string; active: number } | undefined;

  const ok = verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  if (user && ok && user.active !== 1 && user.role === 'cleaner') {
    throw new HttpError(403, 'Your cleaner account is not active yet. Please ask the office to approve it.');
  }
  if (!user || !ok || user.active !== 1 || user.role !== 'cleaner') {
    throw new HttpError(401, 'That email and password do not match. Please check and try again.');
  }

  clearRateLimit(emailKey);
  const token = startTokenSession(user);
  return NextResponse.json({ token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone } });
});
