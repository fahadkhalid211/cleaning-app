import { NextResponse, connection } from 'next/server';
import { getCatalog } from '@/lib/server/catalog';
import { getDb } from '@/lib/server/db';
import { route } from '@/lib/server/http';
import { bookableWindow, openWeekdays } from '@/lib/server/scheduling';
import { getDepositPercentage, isPayPalConfigured, isPayPalLive } from '@/lib/server/paypal';

export const GET = route(async () => {
  await connection();
  return NextResponse.json({
    ...getCatalog(),
    bookable: { ...bookableWindow(), weekdays: openWeekdays(getDb()) },
    depositPercent: getDepositPercentage(),
    paymentsEnabled: isPayPalConfigured(),
    isLive: isPayPalLive(),
  });
});
