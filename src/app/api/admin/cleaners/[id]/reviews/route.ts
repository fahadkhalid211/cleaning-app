import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { HttpError, route } from '@/lib/server/http';
import { reviewsForCleaner } from '@/lib/server/reviews';

export const GET = route<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  await requireUser('admin');
  const id = Number((await params).id);
  if (!Number.isInteger(id)) throw new HttpError(404, 'Cleaner not found.');
  return NextResponse.json(reviewsForCleaner(getDb(), id));
});
