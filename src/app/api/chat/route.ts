import { NextResponse } from 'next/server';
import type { ChatEvent, ChatState } from '@/lib/chat-types';
import { BRAND } from '@/lib/config';
import { isAgentConfigured, reply } from '@/lib/server/agent/agent';
import { chatRating, countChat, createSession, dropSession, loadSession, lockSession, saveSession } from '@/lib/server/agent/store';
import { getSessionUser } from '@/lib/server/auth';
import { clientIp, HttpError, rateLimit, readJson, route } from '@/lib/server/http';

const MAX_MESSAGE = 1000;
const MAX_TURNS = 40;

export const GET = route(async () => {
  const ai = isAgentConfigured();
  const user = await getSessionUser();
  const session = await loadSession(user);
  return NextResponse.json({ ai, signedIn: user?.role === 'customer', items: session?.data.items ?? [], rating: session ? chatRating(session.id) : null } satisfies ChatState);
});

export const DELETE = route(async () => {
  await dropSession();
  return NextResponse.json({ ok: true });
});

export const POST = route(async (req) => {
  if (!isAgentConfigured()) throw new HttpError(503, 'The booking assistant is not available right now.');
  // Each message costs money, so cap how fast and how much one visitor can send.
  rateLimit(`chat:${clientIp(req)}`, 30, 10 * 60 * 1000);
  rateLimit(`chat-day:${clientIp(req)}`, 150, 24 * 60 * 60 * 1000);
  const body = await readJson(req);
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message || message.length > MAX_MESSAGE) throw new HttpError(400, `Please send a message of up to ${MAX_MESSAGE} characters.`);

  const user = await getSessionUser();
  const session = (await loadSession(user)) ?? (await createSession(user));
  if (session.data.items.filter((i) => i.type === 'user').length >= MAX_TURNS) {
    throw new HttpError(429, 'This chat has got long. Please start a new one.');
  }
  const unlock = lockSession(session.id);
  if (!unlock) throw new HttpError(409, 'Still replying to your last message.');

  countChat(session.id);

  const origin = req.headers.get('origin') || process.env.NEXT_PUBLIC_APP_URL || BRAND.url;
  const locale = body.locale === 'cn' ? 'cn' : 'en';
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: ChatEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
        } catch {
          // The visitor closed the page; finish the turn so memory stays complete.
        }
      };
      try {
        const data = structuredClone(session.data);
        const ctx = {
          user,
          data,
          origin,
          locale,
          fill: (values) => send({ t: 'fill', values }),
          show: (item) => {
            data.items.push(item);
            send({ t: 'item', item });
          },
        } satisfies Parameters<typeof reply>[1];
        await reply(message, ctx, (text) => send({ t: 'delta', text }), AbortSignal.timeout(90_000));
        saveSession({ ...session, data });
      } catch (err) {
        if (!(err instanceof HttpError)) console.error('[chat]', err);
        send({
          t: 'error',
          message: err instanceof HttpError ? err.message : `Sorry, something went wrong. Please try again or call ${BRAND.phone}.`,
        });
      } finally {
        unlock();
        try {
          controller.close();
        } catch {}
      }
    },
  });
  return new NextResponse(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'X-Accel-Buffering': 'no' } });
});
