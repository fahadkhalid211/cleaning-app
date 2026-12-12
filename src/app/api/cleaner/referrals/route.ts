import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { route } from '@/lib/server/http';
import { referralSummary } from '@/lib/server/referrals';

/** A cleaner's own referral link, friends and reward money. `balance` is what the office still owes them. */
export const GET = route(async () => {
  const user = await requireUser('cleaner');
  return NextResponse.json(referralSummary(getDb(), user.id));
});
