import { NextResponse } from 'next/server';
import { registerCustomer } from '@/lib/server/accounts';
import { getSessionUser, requireUser } from '@/lib/server/auth';
import { createBooking, listForCustomer, parseDraft } from '@/lib/server/bookings';
import { getCatalog } from '@/lib/server/catalog';
import { getDb } from '@/lib/server/db';
import { clientIp, HttpError, rateLimit, readJson, route } from '@/lib/server/http';
import { calculateDeposit, createCheckoutSession, isPayPalConfigured, siteOrigin } from '@/lib/server/paypal';

export const GET = route(async () => {
  const user = await requireUser('customer');
  return NextResponse.json({ bookings: listForCustomer(getDb(), user.id) });
});

export const POST = route(async (req) => {
  rateLimit(`book:${clientIp(req)}`, 20, 60 * 60 * 1000);
  const body = await readJson(req);
  const draft = parseDraft(body, getCatalog());

  const key = typeof body.requestKey === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(body.requestKey) ? body.requestKey : null;

  const user = await getSessionUser();
  if (user && user.role !== 'customer') {
    throw new HttpError(403, 'Staff accounts cannot make bookings. Please log out first.');
  }
  let customerId = user?.id;
  if (!customerId) {
    if (!body.account || typeof body.account !== 'object') throw new HttpError(401, 'Please create an account or log in to book.');
    rateLimit(`register:${clientIp(req)}`, 10, 60 * 60 * 1000);
    customerId = await registerCustomer(body.account as Record<string, unknown>);
  }

  const created = createBooking(customerId, draft, key, {
    referralCode: body.referralCode,
    depositFor: (total) => calculateDeposit(total).depositAmount,
  });
  const { ref, total, depositAmount } = created;
  const { balanceAmount, depositPercentage, isFullPayment } = calculateDeposit(total);

  let checkoutUrl: string | null = null;
  if (isPayPalConfigured() && total > 0) {
    const origin = siteOrigin(req);
    const referer = req.headers.get('referer') || '';
    const locale = referer.includes('/cn') ? 'cn' : 'en';
    checkoutUrl = await createCheckoutSession({
      bookingRef: ref,
      serviceTitle: draft.serviceTitle,
      totalAmount: total,
      depositAmount,
      date: draft.date,
      origin,
      locale,
    });
  }

  return NextResponse.json({
    ref,
    checkoutUrl,
    total,
    referralDiscount: created.referralDiscount,
    creditUsed: created.creditUsed,
    referralNote: created.referralNote,
    depositAmount,
    balanceAmount,
    depositPercentage,
    isFullPayment,
    paymentsEnabled: Boolean(checkoutUrl),
  }, { status: 201 });
});
