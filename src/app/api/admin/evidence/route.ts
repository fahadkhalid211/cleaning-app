import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { HttpError, route } from '@/lib/server/http';
import { listMedia } from '@/lib/server/evidence';

/** Before/after photos and videos for one booking, oldest first. Admin only. */
export const GET = route(async (req) => {
  await requireUser('admin');
  const ref = new URL(req.url).searchParams.get('ref') ?? '';
  if (!/^HD-[A-Z0-9]{6}$/.test(ref)) throw new HttpError(400, 'Enter a booking reference like HD-ABC123.');
  return NextResponse.json({ media: listMedia(ref) });
});
