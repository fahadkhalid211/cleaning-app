import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { readJson, route } from '@/lib/server/http';
import { listReferralsForAdmin, markCleanerRewardsPaid } from '@/lib/server/referrals';

export const GET = route(async () => {
  await requireUser('admin');
  return NextResponse.json(listReferralsForAdmin(getDb()));
});

/** Records that a cleaner's referral rewards were paid (the payment itself happens outside the app). */
export const POST = route(async (req) => {
  const admin = await requireUser('admin');
  const body = await readJson(req);
  markCleanerRewardsPaid(admin.id, body.cleanerId, body.amount);
  return NextResponse.json(listReferralsForAdmin(getDb()));
});
