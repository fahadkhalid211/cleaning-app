import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { route } from '@/lib/server/http';
import { reviewsForCleaner } from '@/lib/server/reviews';

export const GET = route(async () => {
  const user = await requireUser('cleaner');
  return NextResponse.json(reviewsForCleaner(getDb(), user.id));
});
