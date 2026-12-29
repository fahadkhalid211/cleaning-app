import { NextResponse } from 'next/server';
import type { ChatItem } from '@/lib/chat-types';
import { countChat, createSession, loadSession, lockSession, saveSession } from '@/lib/server/agent/store';
import { prepareBooking } from '@/lib/server/agent/tools';
import { getSessionUser } from '@/lib/server/auth';
import { clientIp, HttpError, rateLimit, readJson, route } from '@/lib/server/http';

// The chat's buttons and form end here: validate, price and show the summary card. Nothing is booked yet.
export const POST = route(async (req) => {
  rateLimit(`chat-prepare:${clientIp(req)}`, 30, 10 * 60 * 1000);
  const body = await readJson(req);
  const user = await getSessionUser();
  if (user && user.role !== 'customer') throw new HttpError(403, 'Staff accounts cannot make bookings. Please log out first.');
  const session = (await loadSession(user)) ?? (await createSession(user));
  const unlock = lockSession(session.id);
  if (!unlock) throw new HttpError(409, 'Still replying to your last message.');
  try {
    countChat(session.id);
    const items: ChatItem[] = [];
    const result = prepareBooking((body.input ?? {}) as Record<string, unknown>, {
      user,
      data: session.data,
      origin: '',
      locale: body.locale === 'cn' ? 'cn' : 'en',
      show: (item) => items.push(item),
      fill: () => {},
    });
    if (!result.shown) throw new HttpError(409, 'That time has just been taken. Please choose another.', 'startMin');
    session.data.items.push(...items);
    saveSession(session);
    return NextResponse.json({ items });
  } finally {
    unlock();
  }
});
