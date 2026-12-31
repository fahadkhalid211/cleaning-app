import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import type { ChatItem, ChatProposal } from '@/lib/chat-types';
import type { SessionUser } from '../auth';
import { getDb } from '../db';

const COOKIE = 'hd_chat';
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_ITEMS = 200;

export interface Proposal extends ChatProposal {
  /** The booking form body; re-validated and re-priced when the customer confirms. */
  input: Record<string, unknown>;
}

export interface ChatData {
  /** What the customer sees; also the assistant's memory. */
  items: ChatItem[];
  proposal: Proposal | null;
}

export interface ChatSession {
  id: string;
  userId: number | null;
  data: ChatData;
}

const emptyData = (): ChatData => ({ items: [], proposal: null });
const hash = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * The visitor's chat, or null. A chat that belonged to a signed-in customer is only shown to that
 * customer, so the next person on a shared computer doesn't see their address.
 */
export async function loadSession(user: SessionUser | null): Promise<ChatSession | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const row = getDb()
    .prepare('SELECT id, user_id, data_json FROM chat_sessions WHERE id = ? AND updated_at > ?')
    .get(hash(token), Date.now() - TTL_MS) as { id: string; user_id: number | null; data_json: string } | undefined;
  if (!row) return null;
  if (row.user_id !== null && row.user_id !== user?.id) return null;
  return { id: row.id, userId: row.user_id ?? user?.id ?? null, data: JSON.parse(row.data_json) as ChatData };
}

export async function createSession(user: SessionUser | null): Promise<ChatSession> {
  const token = randomBytes(32).toString('base64url');
  getDb().prepare('DELETE FROM chat_sessions WHERE updated_at < ?').run(Date.now() - TTL_MS);
  const session: ChatSession = { id: hash(token), userId: user?.id ?? null, data: emptyData() };
  saveSession(session);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: TTL_MS / 1000,
  });
  return session;
}

export function saveSession(s: ChatSession) {
  // Bounds what one visitor can make us store by tapping Review again and again.
  if (s.data.items.length > MAX_ITEMS) s.data.items = s.data.items.slice(-MAX_ITEMS);
  getDb()
    .prepare(
      `INSERT INTO chat_sessions (id, user_id, data_json, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id, data_json = excluded.data_json, updated_at = excluded.updated_at`,
    )
    .run(s.id, s.userId, JSON.stringify(s.data), Date.now());
}

export async function dropSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) getDb().prepare('DELETE FROM chat_sessions WHERE id = ?').run(hash(token));
  jar.delete(COOKIE);
}

// One reply at a time per chat, so two requests can't interleave its history.
const busy = new Set<string>();
export function lockSession(id: string): (() => void) | null {
  if (busy.has(id)) return null;
  busy.add(id);
  return () => void busy.delete(id);
}

// ---------- Figures for the admin ----------

export function countChat(chatId: string) {
  getDb().prepare('INSERT OR IGNORE INTO chat_stats (chat_id, started_at) VALUES (?, ?)').run(chatId, Date.now());
}

export function countChatBooking(chatId: string) {
  getDb().prepare('UPDATE chat_stats SET bookings = bookings + 1 WHERE chat_id = ?').run(chatId);
}

/** 1 = satisfied, 0 = not satisfied. The customer can change their mind; the last answer counts. */
export function rateChat(chatId: string, good: boolean) {
  getDb().prepare('UPDATE chat_stats SET rating = ? WHERE chat_id = ?').run(good ? 1 : 0, chatId);
}

export function chatRating(chatId: string): boolean | null {
  const row = getDb().prepare('SELECT rating FROM chat_stats WHERE chat_id = ?').get(chatId) as { rating: number | null } | undefined;
  return row?.rating == null ? null : row.rating === 1;
}

export interface ChatFigures {
  chats: number;
  booked: number;
  bookings: number;
  satisfied: number;
  notSatisfied: number;
}

export function chatFigures(since: number): ChatFigures {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS chats,
              COALESCE(SUM(bookings > 0), 0) AS booked,
              COALESCE(SUM(bookings), 0) AS bookings,
              COALESCE(SUM(rating = 1), 0) AS satisfied,
              COALESCE(SUM(rating = 0), 0) AS notSatisfied
         FROM chat_stats WHERE started_at >= ?`,
    )
    .get(since) as unknown as ChatFigures;
  return { ...row };
}
