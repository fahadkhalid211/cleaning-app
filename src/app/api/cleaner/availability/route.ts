import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getAvailability, saveAvailability } from '@/lib/server/cleaner-availability';
import { getDb } from '@/lib/server/db';
import { readJson, route } from '@/lib/server/http';

/** A cleaner's own working hours and time off. */
export const GET = route(async () => {
  const user = await requireUser('cleaner');
  return NextResponse.json(getAvailability(getDb(), user.id));
});

export const PUT = route(async (req) => {
  const user = await requireUser('cleaner');
  return NextResponse.json(saveAvailability(user.id, user.id, await readJson(req)));
});
