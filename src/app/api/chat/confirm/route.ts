import { NextResponse } from 'next/server';
import type { ChatItem } from '@/lib/chat-types';
import { BRAND, formatMoney } from '@/lib/config';
import { addDays } from '@/lib/dates';
import { countChatBooking, loadSession, lockSession, saveSession } from '@/lib/server/agent/store';
import { nextFreeDates } from '@/lib/server/agent/tools';
import { requireUser } from '@/lib/server/auth';
import { createBooking, parseDraft } from '@/lib/server/bookings';
import { getCatalog } from '@/lib/server/catalog';
import { clientIp, HttpError, rateLimit, readJson, route } from '@/lib/server/http';
import { calculateDeposit, createCheckoutSession, isPayPalConfigured } from '@/lib/server/paypal';

// The only place the chat creates a booking: the customer pressed Confirm on the summary card.
// No AI involved; it is priced and clash-checked exactly like the booking form.
export const POST = route(async (req) => {
  rateLimit(`book:${clientIp(req)}`, 20, 60 * 60 * 1000);
  const user = await requireUser('customer');
  const body = await readJson(req);
  const session = await loadSession(user);
  const proposal = session?.data.proposal;
  if (!session || !proposal || proposal.id !== body.proposalId) {
    throw new HttpError(409, 'That summary has expired. Check your details and tap Review my booking.', 'summary');
  }
  const unlock = lockSession(session.id);
  if (!unlock) throw new HttpError(409, 'Still replying to your last message.');

  try {
    session.userId = user.id;
    const data = session.data;
    const finish = (items: ChatItem[]) => {
      data.items.push(...items);
      data.proposal = null;
      saveSession(session);
      return NextResponse.json({ items });
    };

    let created;
    let draft;
    try {
      draft = parseDraft(proposal.input, getCatalog());
      if (Math.abs(draft.total - proposal.total) > 0.005) {
        return finish([{ type: 'assistant', text: `The price for this clean has just changed to ${formatMoney(draft.total)}. Say "show it again" to see the new summary.` }]);
      }
      created = createBooking(user.id, draft, proposal.id, {
        referralCode: proposal.input.referralCode,
        depositFor: (total) => calculateDeposit(total).depositAmount,
      });
    } catch (err) {
      if (!(err instanceof HttpError)) throw err;
      // Someone else took the slot, or the service or date is no longer offered.
      let text = err.message;
      if (draft && err.status === 409) {
        // Nearest to the day they wanted, starting with any other time on that day.
        const next = nextFreeDates(addDays(draft.date, -1), draft.durationMin, user);
        if (next.length) text += ` Next free: ${next.map((n) => `${n.weekday} ${n.date} at ${n.times.slice(0, 3).join(', ')}`).join('; ')}.`;
      }
      return finish([{ type: 'assistant', text }]);
    }

    countChatBooking(session.id);

    let checkoutUrl: string | null = null;
    if (isPayPalConfigured() && created.total > 0) {
      try {
        checkoutUrl = await createCheckoutSession({
          bookingRef: created.ref,
          serviceTitle: draft.serviceTitle,
          totalAmount: created.total,
          depositAmount: created.depositAmount,
          date: draft.date,
          origin: req.headers.get('origin') || process.env.NEXT_PUBLIC_APP_URL || BRAND.url,
          locale: body.locale === 'cn' ? 'cn' : 'en',
        });
      } catch (err) {
        // The booking stands; the link can be asked for again.
        console.error('[chat] payment link failed', created.ref, err);
      }
    }
    return finish([
      { type: 'booked', ref: created.ref, total: created.total, deposit: checkoutUrl ? created.depositAmount : 0, checkoutUrl },
    ]);
  } finally {
    unlock();
  }
});
