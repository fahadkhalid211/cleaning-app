import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { DatabaseSync } from 'node:sqlite';
import { audit, getDb } from './db';
import { HttpError } from './http';

/**
 * Before/after photos and videos for a clean. Captured inside the staff app, stamped with the
 * cleaner's name, email, time and the address, uploaded to the booking and kept for good so we can
 * look back at the state of a property. See the `job_media` table.
 */

export type Phase = 'before' | 'after';
export type Kind = 'photo' | 'video';

export const PHASES: readonly Phase[] = ['before', 'after'];

const LIMITS: Record<Kind, number> = { photo: 12 * 1024 * 1024, video: 120 * 1024 * 1024 };
/** Media must have been captured this recently, so nothing old can be uploaded afterwards. */
const MAX_AGE_MS = 45 * 60 * 1000;
const MAX_FUTURE_MS = 3 * 60 * 1000;
/** Allowed clock difference between the phone and the server when checking the job start. */
const START_SKEW_MS = 3 * 60 * 1000;
const MAX_FILES_PER_PHASE = 30;

/** Phones record MP4; browsers record MP4 (Safari) or WebM (Chrome, Firefox, Edge). */
export const ALLOWED_TYPES: Record<Kind, readonly string[]> = { photo: ['image/jpeg'], video: ['video/mp4', 'video/webm'] };
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/webm': 'webm' };

export function evidenceRoot(): string {
  if (process.env.EVIDENCE_DIR) return path.resolve(process.env.EVIDENCE_DIR);
  if (process.env.NODE_ENV === 'production') return path.join(os.homedir(), 'hoodie-data', 'evidence');
  return path.join(process.cwd(), 'data', 'evidence');
}

export interface MediaRow {
  id: number;
  booking_ref: string;
  user_id: number;
  phase: Phase;
  kind: Kind;
  mime: string;
  size_bytes: number;
  sha256: string;
  rel_path: string;
  captured_at: string;
  uploaded_at: string;
  stamp_name: string;
  stamp_email: string;
  stamp_address: string;
  device: string;
}

export interface MediaView {
  id: number;
  phase: Phase;
  kind: Kind;
  sizeBytes: number;
  sha256: string;
  capturedAt: string;
  uploadedAt: string;
  stampName: string;
  stampEmail: string;
  stampAddress: string;
  device: string;
}

const toView = (r: MediaRow): MediaView => ({
  id: r.id,
  phase: r.phase,
  kind: r.kind,
  sizeBytes: r.size_bytes,
  sha256: r.sha256,
  capturedAt: r.captured_at,
  // SQLite's datetime('now') is UTC without a zone marker.
  uploadedAt: r.uploaded_at.replace(' ', 'T') + 'Z',
  stampName: r.stamp_name,
  stampEmail: r.stamp_email,
  stampAddress: r.stamp_address,
  device: r.device,
});

export function evidenceCounts(db: DatabaseSync, bookingId: number): { before: number; after: number } {
  const rows = db.prepare('SELECT phase, COUNT(*) AS n FROM job_media WHERE booking_id = ? GROUP BY phase').all(bookingId) as { phase: Phase; n: number }[];
  const out = { before: 0, after: 0 };
  for (const r of rows) out[r.phase] = r.n;
  return out;
}

/** A job can only be finished once there is at least one "before" and one "after" photo or video. */
export function assertEvidenceForCompletion(db: DatabaseSync, bookingId: number) {
  const c = evidenceCounts(db, bookingId);
  if (c.before === 0 && c.after === 0) {
    throw new HttpError(409, 'Add before and after photos or video in the Hoodie staff app before finishing this job.');
  }
  if (c.before === 0) throw new HttpError(409, 'Add at least one "before" photo or video before finishing this job.');
  if (c.after === 0) throw new HttpError(409, 'Add at least one "after" photo or video before finishing this job.');
}

export function listMedia(bookingRef: string): MediaView[] {
  const rows = getDb().prepare('SELECT * FROM job_media WHERE booking_ref = ? ORDER BY captured_at, id').all(bookingRef) as unknown as MediaRow[];
  return rows.map(toView);
}

export function getMediaRow(id: number): MediaRow | undefined {
  return getDb().prepare('SELECT * FROM job_media WHERE id = ?').get(id) as unknown as MediaRow | undefined;
}

export function mediaPath(row: MediaRow): string {
  const root = evidenceRoot();
  const full = path.resolve(root, row.rel_path);
  if (!full.startsWith(root + path.sep)) throw new HttpError(404, 'File not found.');
  return full;
}

function looksLike(mime: string, head: Buffer): boolean {
  if (mime === 'image/jpeg') return head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  // WebM starts with the EBML marker 1A 45 DF A3.
  if (mime === 'video/webm') return head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3;
  // MP4 / MOV: 4 size bytes, then "ftyp".
  return head.length >= 8 && head.subarray(4, 8).toString('latin1') === 'ftyp';
}

export interface UploadInput {
  cleaner: { id: number; name: string; email: string };
  ref: string;
  phase: Phase;
  kind: Kind;
  mime: string;
  capturedAt: Date;
  device: string;
  ip: string;
  contentLength: number | null;
  body: ReadableStream<Uint8Array> | null;
}

/** Checks the job, streams the upload to disk, checks what arrived, and records it. */
export async function saveUpload(input: UploadInput): Promise<MediaView> {
  const db = getDb();
  const booking = db
    .prepare('SELECT id, ref, cleaner_id, status, date, street, city, postcode, started_at FROM bookings WHERE ref = ?')
    .get(input.ref) as
    | { id: number; ref: string; cleaner_id: number; status: string; date: string; street: string; city: string; postcode: string; started_at: string | null }
    | undefined;
  if (!booking || booking.cleaner_id !== input.cleaner.id) throw new HttpError(404, 'Job not found.');
  if (booking.status !== 'in_progress') throw new HttpError(409, 'Start the job before adding photos or video.');

  const now = Date.now();
  const captured = input.capturedAt.getTime();
  if (!Number.isFinite(captured) || captured > now + MAX_FUTURE_MS) throw new HttpError(400, 'The capture time on this file is not valid. Please capture it again.');
  if (now - captured > MAX_AGE_MS) throw new HttpError(409, 'This was captured too long ago. Please capture it again with the app camera.');
  if (booking.started_at && captured < Date.parse(booking.started_at) - START_SKEW_MS) {
    throw new HttpError(409, 'This was captured before the job started. Please capture it again.');
  }

  const existing = db.prepare('SELECT COUNT(*) AS n FROM job_media WHERE booking_id = ? AND phase = ?').get(booking.id, input.phase) as { n: number };
  if (existing.n >= MAX_FILES_PER_PHASE) throw new HttpError(409, 'You have added the maximum number of files for this part of the job.');

  if (!ALLOWED_TYPES[input.kind].includes(input.mime)) throw new HttpError(415, 'Unsupported file type.');
  const limit = LIMITS[input.kind];
  if (input.contentLength !== null && input.contentLength > limit) throw new HttpError(413, 'That file is too large.');
  if (!input.body) throw new HttpError(400, 'No file received.');

  const rel = path.join(booking.ref, `${input.phase}-${Date.now()}-${randomBytes(6).toString('hex')}.${EXT[input.mime]}`);
  const full = path.join(evidenceRoot(), rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });

  const hash = createHash('sha256');
  let size = 0;
  let head = Buffer.alloc(0);
  const watch = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      size += chunk.length;
      if (size > limit) return cb(new HttpError(413, 'That file is too large.'));
      if (head.length < 12) head = Buffer.concat([head, chunk.subarray(0, 12 - head.length)]);
      hash.update(chunk);
      cb(null, chunk);
    },
  });

  try {
    const { Readable } = await import('node:stream');
    await pipeline(Readable.fromWeb(input.body as import('node:stream/web').ReadableStream), watch, fs.createWriteStream(full, { flags: 'wx' }));
    if (size === 0 || !looksLike(input.mime, head)) throw new HttpError(400, `That is not a valid ${input.kind === 'photo' ? 'photo' : 'video'} file.`);
  } catch (err) {
    fs.rm(full, { force: true }, () => {});
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'The upload was interrupted. Please try again.');
  }

  const address = [booking.street, booking.city, booking.postcode].filter(Boolean).join(', ');
  const info = db
    .prepare(
      `INSERT INTO job_media (booking_id, booking_ref, user_id, phase, kind, mime, size_bytes, sha256, rel_path, captured_at,
                              stamp_name, stamp_email, stamp_address, device, ip)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      booking.id, booking.ref, input.cleaner.id, input.phase, input.kind, input.mime, size, hash.digest('hex'), rel,
      input.capturedAt.toISOString(), input.cleaner.name, input.cleaner.email, address, input.device.slice(0, 120), input.ip.slice(0, 64),
    );
  audit(input.cleaner.id, 'job.media', `${booking.ref} ${input.phase} ${input.kind} #${info.lastInsertRowid}`);
  return toView(getMediaRow(Number(info.lastInsertRowid))!);
}
