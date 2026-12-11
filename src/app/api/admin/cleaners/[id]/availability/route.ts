import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getAvailability, saveAvailability } from '@/lib/server/cleaner-availability';
import { getDb } from '@/lib/server/db';
import { HttpError, readJson, route } from '@/lib/server/http';

type Ctx = { params: Promise<{ id: string }> };

async function cleanerId(params: Ctx['params']) {
  const id = Number((await params).id);
  const ok = Number.isInteger(id) && getDb().prepare("SELECT 1 FROM users WHERE id = ? AND role = 'cleaner'").get(id);
  if (!ok) throw new HttpError(404, 'Cleaner not found.');
  return id;
}

/** Admin view and edit of one cleaner's working hours and time off. */
export const GET = route<Ctx>(async (_req, { params }) => {
  await requireUser('admin');
  return NextResponse.json(getAvailability(getDb(), await cleanerId(params)));
});

export const PUT = route<Ctx>(async (req, { params }) => {
  const admin = await requireUser('admin');
  return NextResponse.json(saveAvailability(admin.id, await cleanerId(params), await readJson(req)));
});
