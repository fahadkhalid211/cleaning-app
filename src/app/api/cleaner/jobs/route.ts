import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { listForCleaner } from '@/lib/server/bookings';
import { getDb } from '@/lib/server/db';
import { evidenceCounts } from '@/lib/server/evidence';
import { route } from '@/lib/server/http';
import { nowInBusinessTz } from '@/lib/dates';

export const GET = route(async () => {
  const user = await requireUser('cleaner');
  const today = nowInBusinessTz().date;
  const db = getDb();
  const jobs = listForCleaner(db, user.id, today).map((j) => {
    const row = db.prepare('SELECT id FROM bookings WHERE ref = ?').get(j.ref) as { id: number };
    return { ...j, evidence: evidenceCounts(db, row.id) };
  });
  return NextResponse.json({ today, jobs });
});
