import { NextResponse } from 'next/server';
import { chatFigures } from '@/lib/server/agent/store';
import { requireUser } from '@/lib/server/auth';
import { route } from '@/lib/server/http';

const DAY = 24 * 60 * 60 * 1000;

export const GET = route(async () => {
  await requireUser('admin');
  return NextResponse.json({
    week: chatFigures(Date.now() - 7 * DAY),
    month: chatFigures(Date.now() - 30 * DAY),
    all: chatFigures(0),
  });
});
