import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { route } from '@/lib/server/http';
import { listHostelRoomsForAdmin } from '@/lib/server/hostel-admin';
import { nowInBusinessTz } from '@/lib/dates';

export const GET = route(async () => {
  await requireUser('admin');
  const today = nowInBusinessTz().date;
  return NextResponse.json({ today, rooms: listHostelRoomsForAdmin(today) });
});
