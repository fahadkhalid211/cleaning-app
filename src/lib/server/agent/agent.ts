import 'server-only';
import { BRAND } from '@/lib/config';
import { addDays, nowInBusinessTz } from '@/lib/dates';
import { HttpError } from '../http';
import type { ChatData } from './store';
import { catalogText, runTool, TOOLS, weekdayName, type ToolContext } from './tools';

// Groq's OpenAI-compatible API over plain fetch (no SDK), like the PayPal code.
// Env: GROQ_API_KEY, and optionally GROQ_MODEL if Groq retires the default.
const API = `${process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1'}/chat/completions`;
const MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const MAX_STEPS = 5;
/** How much of the chat is re-sent. The free plan's token limit is small, so earlier tool results are not. */
const MEMORY_ITEMS = 24;

const RULES = `You are the booking assistant on ${BRAND.name}'s website (London home cleaning). Book cleans in this chat.
- Use only the facts below and tool results. Never calculate a price, duration or free time yourself. If unsure, give the phone number ${BRAND.phone}.
- Customers book by tapping the buttons and form under the chat. Do not ask for booking details or list the options yourself: answer their question briefly and point them to the buttons.
- If they type booking details (service, rooms, extras, frequency, date, time, address), call fill_booking_form with exactly those.
- If they ask about a date or time that is taken, offer the nearest free ones from the tool.
- Nothing is booked until the customer presses Confirm on the summary card. Never ask for passwords or card details.
- A repeating frequency books the first visit only. You cannot cancel or move bookings (send them to My bookings) or book the staff hostel.
- Reply in the customer's language with at most two short sentences (under 35 words). Plain text only: no asterisks, lists, headings or tables. Never repeat what the buttons or summary card show.`;

export const isAgentConfigured = () => Boolean(process.env.GROQ_API_KEY);

interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}
type Message =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

function memory(data: ChatData): Message[] {
  return data.items.slice(-MEMORY_ITEMS).map((i): Message => {
    switch (i.type) {
      case 'user':
        return { role: 'user', content: i.text };
      case 'assistant':
        return { role: 'assistant', content: i.text.slice(0, 700) };
      case 'proposal':
        return { role: 'assistant', content: `[Summary card shown, not yet booked: ${i.proposal.lines.map((l) => `${l.label} ${l.value}`).join('; ')}; total £${i.proposal.total}]` };
      case 'booked':
        return { role: 'assistant', content: `[Customer confirmed: booking ${i.ref} is made, total £${i.total}]` };
      case 'pay':
        return { role: 'assistant', content: `[Payment button shown for ${i.ref}]` };
    }
  });
}

/** Date and sign-in state. Goes last so the unchanging part of the prompt can be cached. */
function context(ctx: ToolContext): string {
  const today = nowInBusinessTz().date;
  const days = Array.from({ length: 8 }, (_, i) => addDays(today, i)).map((d) => `${weekdayName(d).slice(0, 3)} ${d}`);
  const who =
    ctx.user?.role === 'customer'
      ? `Signed in: ${ctx.user.name}, ${ctx.user.email}, ${ctx.user.phone}.`
      : ctx.user
        ? 'Staff account: cannot book.'
        : 'Not signed in.';
  return `TODAY ${days[0]}. NEXT: ${days.slice(1).join(', ')}. ${who} Site language: ${ctx.locale === 'cn' ? 'Chinese' : 'English'}.`;
}

const busyMessage = `The assistant is busy right now. Please try again in a minute, use the Book a clean page, or call ${BRAND.phone}.`;

async function complete(messages: Message[], signal: AbortSignal): Promise<{ content: string | null; tool_calls?: ToolCall[] }> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(API, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages,
        tools: TOOLS,
        temperature: 0.3,
        max_completion_tokens: 1500,
        ...(MODEL.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : {}),
      }),
      signal,
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { choices: { message: { content: string | null; tool_calls?: ToolCall[] } }[] };
      return data.choices[0].message;
    }
    const detail = await res.text();
    if (res.status === 429) {
      // Per-minute limits clear quickly, so wait if Groq asks for a short pause.
      const wait = Number(res.headers.get('retry-after'));
      if (attempt < 2 && wait > 0 && wait <= 20) {
        await new Promise((r) => setTimeout(r, wait * 1000));
        continue;
      }
      console.warn('[chat] Groq limit reached', detail.slice(0, 300));
      throw new HttpError(429, busyMessage);
    }
    // The model sometimes writes a malformed tool call; asking again usually fixes it.
    if (res.status === 400 && detail.includes('tool_use_failed') && attempt < 2) continue;
    throw new Error(`Groq request failed (${res.status}): ${detail.slice(0, 500)}`);
  }
}

/** Models often send null for an optional field they mean to leave out. */
const parseArgs = (json: string) => JSON.parse(json || '{}', (_key, value) => (value === null ? undefined : value)) as Record<string, unknown>;

/** The chat shows plain text, so drop any markdown the model writes anyway. */
const plain = (text: string) => text.replace(/\*\*|__|`|^#{1,6}\s+/gm, '').replace(/^\s*[*-]\s+/gm, '• ').trim();

/** Runs one customer message through the model and its tools, adding what the customer sees to ctx.data. */
export async function reply(message: string, ctx: ToolContext, onText: (text: string) => void, signal: AbortSignal) {
  const messages: Message[] = [
    { role: 'system', content: `${RULES}\n\n${catalogText()}\n\n${context(ctx)}` },
    ...memory(ctx.data),
    { role: 'user', content: message },
  ];
  ctx.data.items.push({ type: 'user', text: message });

  let said = false;
  const say = (text: string) => {
    onText(said ? `\n\n${text}` : text);
    said = true;
    ctx.data.items.push({ type: 'assistant', text });
  };

  for (let step = 0; step < MAX_STEPS; step++) {
    const answer = await complete(messages, signal);
    // Anything said alongside a tool call is repeated afterwards, so only the final answer is shown.
    const text = answer.tool_calls?.length ? '' : plain(answer.content ?? '');
    if (text) say(text);
    if (!answer.tool_calls?.length) {
      if (!text && !said) throw new HttpError(502, 'Sorry, I did not catch that. Please try again.');
      return;
    }
    messages.push({ role: 'assistant', content: answer.content, tool_calls: answer.tool_calls });
    // Filling the form needs no second request: saves the free plan's allowance.
    if (answer.tool_calls.every((c) => c.function.name === 'fill_booking_form')) {
      for (const call of answer.tool_calls) await runTool(call.function.name, parseArgs(call.function.arguments), ctx);
      say(ctx.locale === 'cn' ? '好的，已为您填好。请在下方继续选择。' : "Got it, I've filled that in. Carry on with the buttons below.");
      return;
    }
    for (const call of answer.tool_calls) {
      let out: unknown;
      try {
        out = await runTool(call.function.name, parseArgs(call.function.arguments), ctx);
      } catch (err) {
        if (!(err instanceof HttpError)) console.error('[chat] tool failed', call.function.name, err);
        out = { error: err instanceof HttpError ? err.message : 'That did not work on our side.' };
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(out) });
    }
  }
  throw new HttpError(500, 'Sorry, I got stuck. Please try rephrasing.');
}
