import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { readJson, route } from '@/lib/server/http';
import { updateHostelRoomByAdmin } from '@/lib/server/hostel-admin';

export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireUser('admin');
  const { id } = await params;
  updateHostelRoomByAdmin(admin.id, id, await readJson(req));
  return NextResponse.json({ ok: true });
});
