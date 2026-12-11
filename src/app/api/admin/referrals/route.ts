import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { route } from '@/lib/server/http';
import { listReferralsForAdmin } from '@/lib/server/referrals';

export const GET = route(async () => {
  await requireUser('admin');
  return NextResponse.json(listReferralsForAdmin(getDb()));
});
