import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { HttpError, clientIp, rateLimit, route } from '@/lib/server/http';
import { ALLOWED_TYPES, listMedia, saveUpload, PHASES, type Kind, type Phase } from '@/lib/server/evidence';

type Ctx = { params: Promise<{ ref: string }> };

function ownJob(cleanerId: number, ref: string) {
  const row = getDb().prepare('SELECT status FROM bookings WHERE ref = ? AND cleaner_id = ?').get(ref, cleanerId) as { status: string } | undefined;
  if (!row) throw new HttpError(404, 'Job not found.');
  return row;
}

/** What has been added so far. Only while the job is running: once it is done the area is hidden. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const user = await requireUser('cleaner');
  const { ref } = await params;
  const job = ownJob(user.id, ref);
  if (job.status !== 'in_progress') throw new HttpError(409, 'This job is not in progress.');
  return NextResponse.json({ media: listMedia(ref) });
});

/**
 * Upload one photo or video. The file is the raw request body (image/jpeg, video/mp4 or video/webm); the details
 * travel in the query string. Name, email and address are taken from the account and the booking,
 * never from the request.
 */
export const POST = route<Ctx>(async (req, { params }) => {
  const user = await requireUser('cleaner');
  const { ref } = await params;
  if (!/^HD-[A-Z0-9]{6}$/.test(ref)) throw new HttpError(404, 'Job not found.');
  rateLimit(`media:${user.id}`, 120, 60 * 60 * 1000);

  const q = new URL(req.url).searchParams;
  const phase = q.get('phase') as Phase;
  const kind = q.get('kind') as Kind;
  if (!PHASES.includes(phase)) throw new HttpError(400, 'Choose before or after.');
  if (kind !== 'photo' && kind !== 'video') throw new HttpError(400, 'Choose photo or video.');
  const type = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_TYPES[kind].includes(type)) throw new HttpError(415, 'Unsupported file type.');
  const capturedAt = new Date(q.get('capturedAt') ?? '');
  const len = Number(req.headers.get('content-length'));

  const media = await saveUpload({
    cleaner: { id: user.id, name: user.name, email: user.email },
    ref,
    phase,
    kind,
    mime: type,
    capturedAt,
    device: req.headers.get('x-device') ?? '',
    ip: clientIp(req),
    contentLength: Number.isFinite(len) && len > 0 ? len : null,
    body: req.body,
  });
  return NextResponse.json({ media }, { status: 201 });
});
