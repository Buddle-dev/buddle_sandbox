import { NextResponse } from 'next/server';

import { serverSupabase } from '../../../src/blog/comments/supabase-db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/health — Vercel Cron 이 하루 한 번 부른다(vercel.json).
 * Supabase 무료 티어는 7일 동안 요청이 없으면 일시정지되므로, DB 를 가볍게 한 번 건드려 깨워 둔다.
 * CRON_SECRET 이 설정돼 있으면 Vercel 이 보내는 Bearer 토큰만 받는다.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const db = serverSupabase();
  if (!db) return NextResponse.json({ ok: true, db: 'disabled' }, { headers: { 'Cache-Control': 'no-store' } });
  const { error } = await db.rpc('health');
  return NextResponse.json(
    { ok: !error, db: error ? 'error' : 'ok' },
    { status: error ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
