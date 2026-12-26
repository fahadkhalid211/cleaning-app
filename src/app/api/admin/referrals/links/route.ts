import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { readJson, route } from '@/lib/server/http';
import { createReferralLink, listReferralsForAdmin, setReferralLinkActive } from '@/lib/server/referrals';

export const POST = route(async (req) => {
  const admin = await requireUser('admin');
  createReferralLink(admin.id, await readJson(req));
  return NextResponse.json(listReferralsForAdmin(getDb()));
});

export const PATCH = route(async (req) => {
  const admin = await requireUser('admin');
  const body = await readJson(req);
  setReferralLinkActive(admin.id, body.id, body.active);
  return NextResponse.json(listReferralsForAdmin(getDb()));
});
