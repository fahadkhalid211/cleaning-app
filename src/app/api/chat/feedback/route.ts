import { NextResponse } from 'next/server';
import { loadSession, rateChat } from '@/lib/server/agent/store';
import { getSessionUser } from '@/lib/server/auth';
import { clientIp, HttpError, rateLimit, readJson, route } from '@/lib/server/http';

export const POST = route(async (req) => {
  rateLimit(`chat-rate:${clientIp(req)}`, 20, 10 * 60 * 1000);
  const body = await readJson(req);
  if (typeof body.good !== 'boolean') throw new HttpError(400, 'Invalid request.');
  const session = await loadSession(await getSessionUser());
  if (!session) throw new HttpError(404, 'Chat not found.');
  rateChat(session.id, body.good);
  return NextResponse.json({ ok: true });
});
