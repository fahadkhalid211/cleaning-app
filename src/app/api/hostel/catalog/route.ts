import { NextResponse } from 'next/server';
import { route } from '@/lib/server/http';
import { getHostelAddons, listHostelRooms } from '@/lib/server/hostel';
import { HOSTEL_DEPOSIT_PERCENT, isPayPalConfigured, isPayPalLive } from '@/lib/server/paypal';

export const GET = route(async () => {
  const rooms = listHostelRooms();
  const addons = getHostelAddons();
  const depositPercent = HOSTEL_DEPOSIT_PERCENT;
  const paymentsEnabled = isPayPalConfigured();
  const isLive = isPayPalLive();

  return NextResponse.json({
    rooms,
    addons,
    depositPercent,
    paymentsEnabled,
    isLive,
  });
});
