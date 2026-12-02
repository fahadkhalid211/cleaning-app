import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { route } from '@/lib/server/http';
import { listHostelBookingsForAdmin } from '@/lib/server/hostel-admin';
import { nowInBusinessTz } from '@/lib/dates';
import type { HostelBookingStatus } from '@/lib/types';

const RANGES = ['tonight', 'upcoming', 'all'] as const;
const STATUSES: HostelBookingStatus[] = ['confirmed', 'checked_in', 'checked_out', 'cancelled'];

export const GET = route(async (req) => {
  await requireUser('admin');
  const p = new URL(req.url).searchParams;
  const range = p.get('range') as (typeof RANGES)[number] | null;
  const status = p.get('status') as HostelBookingStatus | null;
  const q = p.get('q')?.slice(0, 60).trim();
  return NextResponse.json({
    bookings: listHostelBookingsForAdmin({
      today: nowInBusinessTz().date,
      range: range && RANGES.includes(range) ? range : 'upcoming',
      status: status && STATUSES.includes(status) ? status : undefined,
      q: q || undefined,
    }),
  });
});
