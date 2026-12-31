import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { HttpError, route } from '@/lib/server/http';
import { getHostelBookingForCustomer } from '@/lib/server/hostel';
import { createCheckoutSession, isPayPalConfigured, siteOrigin } from '@/lib/server/paypal';

type Ctx = { params: Promise<{ ref: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const user = await requireUser('cleaner');
  const { ref } = await params;

  const booking = getHostelBookingForCustomer(user.id, ref);

  if (booking.status === 'cancelled') throw new HttpError(409, 'This stay has been cancelled.');

  if (booking.paymentStatus === 'paid' || booking.paymentStatus === 'deposit_paid') {
    throw new HttpError(400, 'This booking has already been paid.');
  }

  if (!isPayPalConfigured()) {
    throw new HttpError(503, 'Online payment is not available at this time.');
  }

  const origin = siteOrigin(req);
  const checkoutUrl = await createCheckoutSession({
    bookingRef: booking.ref,
    serviceTitle: `Hostel Bed ${booking.bedLabel} (${booking.roomName})`,
    totalAmount: booking.total,
    // Older stays may have been saved with a part deposit; they are now paid in full too.
    depositAmount: booking.total,
    date: `${booking.checkIn} to ${booking.checkOut}`,
    origin,
  });

  return NextResponse.json({ checkoutUrl });
});
