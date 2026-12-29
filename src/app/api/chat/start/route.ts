import { NextResponse } from 'next/server';
import { countChat, createSession, loadSession } from '@/lib/server/agent/store';
import { getSessionUser } from '@/lib/server/auth';
import { clientIp, rateLimit, route } from '@/lib/server/http';

/** The first tap in the chat: starts its memory and counts it for the admin's figures. */
export const POST = route(async (req) => {
  rateLimit(`chat-start:${clientIp(req)}`, 30, 10 * 60 * 1000);
  const user = await getSessionUser();
  const session = (await loadSession(user)) ?? (await createSession(user));
  countChat(session.id);
  return NextResponse.json({ ok: true });
});
