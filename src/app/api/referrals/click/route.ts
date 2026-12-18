import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { clientIp, rateLimit, readJson, route } from '@/lib/server/http';
import { recordClick } from '@/lib/server/referrals';

/**
 * Counts an opened referral link. Sent by the landing page once it runs in a real browser, so
 * WhatsApp-style link previews and search bots aren't counted. Only a daily total is stored,
 * nothing about the visitor; the address is used in memory to ignore quick refreshes.
 */
export const POST = route(async (req) => {
  const { code } = await readJson(req, 1024);
  const ip = clientIp(req);
  rateLimit(`ref-click:${ip}`, 60, 60 * 60 * 1000);
  const agent = (req.headers.get('user-agent') ?? '').slice(0, 200);
  try {
    rateLimit(`ref-click:${String(code).slice(0, 20).toUpperCase()}:${ip}:${agent}`, 1, 10 * 60 * 1000);
  } catch {
    return NextResponse.json({ ok: true }); // the same visitor refreshing
  }
  recordClick(getDb(), code, (await getSessionUser())?.id ?? null);
  return NextResponse.json({ ok: true });
});
