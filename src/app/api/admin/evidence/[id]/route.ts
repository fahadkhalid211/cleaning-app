import fs from 'node:fs';
import { requireUser } from '@/lib/server/auth';
import { audit } from '@/lib/server/db';
import { HttpError, route } from '@/lib/server/http';
import { getMediaRow, mediaPath } from '@/lib/server/evidence';

/** The file itself, with Range support so videos can be played and skipped through. Admin only. */
export const GET = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const admin = await requireUser('admin');
  const { id } = await params;
  const row = /^\d{1,9}$/.test(id) ? getMediaRow(Number(id)) : undefined;
  if (!row) throw new HttpError(404, 'File not found.');
  const file = mediaPath(row);
  let size: number;
  try {
    size = fs.statSync(file).size;
  } catch {
    throw new HttpError(404, 'File not found.');
  }

  const headers: Record<string, string> = {
    'Content-Type': row.mime,
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
    'Content-Disposition': `inline; filename="${row.booking_ref}-${row.phase}-${row.id}.${row.mime === 'image/jpeg' ? 'jpg' : row.mime === 'video/webm' ? 'webm' : 'mp4'}"`,
  };
  if (!new URL(req.url).searchParams.has('thumb')) audit(admin.id, 'evidence.view', `${row.booking_ref} #${row.id}`);

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
  let start = 0;
  let end = size - 1;
  let status = 200;
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), size - 1);
    } else {
      start = Math.max(0, size - Number(range[2]));
    }
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['Content-Length'] = String(end - start + 1);
  const stream = fs.createReadStream(file, { start, end });
  const body = new ReadableStream({
    start(c) {
      stream.on('data', (d) => c.enqueue(new Uint8Array(d as Buffer)));
      stream.on('end', () => c.close());
      stream.on('error', (e) => c.error(e));
    },
    cancel() {
      stream.destroy();
    },
  });
  return new Response(body, { status, headers });
});
