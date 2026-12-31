import { NextResponse } from 'next/server';
import { dropSession } from '@/lib/server/agent/store';
import { endSession } from '@/lib/server/auth';
import { route } from '@/lib/server/http';

export const POST = route(async () => {
  await endSession();
  // The chat can hold an address: don't leave it for the next person on a shared computer.
  await dropSession();
  return NextResponse.json({ ok: true });
});
