import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { readJson, route } from '@/lib/server/http';
import { saveReview } from '@/lib/server/reviews';

/** A customer rates one of their own completed cleans, or changes the rating they gave. */
export const PUT = route<{ params: Promise<{ ref: string }> }>(async (req, { params }) => {
  const user = await requireUser('customer');
  const { ref } = await params;
  saveReview(user.id, ref, await readJson(req));
  return NextResponse.json({ ok: true });
});
