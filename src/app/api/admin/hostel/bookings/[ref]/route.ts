import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { readJson, route } from '@/lib/server/http';
import { updateHostelBookingByAdmin } from '@/lib/server/hostel-admin';

export const PATCH = route<{ params: Promise<{ ref: string }> }>(async (req, { params }) => {
  const admin = await requireUser('admin');
  const { ref } = await params;
  updateHostelBookingByAdmin(admin.id, ref, await readJson(req));
  return NextResponse.json({ ok: true });
});
