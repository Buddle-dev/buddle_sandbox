import 'server-only';

import { NextResponse } from 'next/server';

import { isOwnerSession } from '../editor/can-write';
import { posts } from '../posts';
import { commentsConfig } from './config';
import { clientIp, createCommentsService, type RequestContext, type Result } from './service';
import { serverSupabase, supabaseCommentsDb } from './supabase-db';

/** Route Handler 공용 조립 — env 가 없으면 db=null 이라 모든 응답이 503 disabled */
export function commentsService() {
  const client = serverSupabase();
  return createCommentsService(client ? supabaseCommentsDb(client) : null, async (slug) => (await posts.get(slug)) !== null);
}

export async function requestContext(req: Request): Promise<RequestContext> {
  // 「작성자」 배지는 실제 소유자 세션일 때만 — 개발용 우회 플래그로는 붙지 않는다
  return { ip: clientIp(req.headers), salt: commentsConfig()?.ipSalt ?? '', isAuthor: await isOwnerSession() };
}

/**
 * 쓰기 요청 앞단 검사. 다른 사이트가 방문자 브라우저로 폼 POST 를 보내(방문자 ip 로 스팸 · 잠금 유발) 못 하게:
 * - content-type 은 application/json 만 — 교차 출처면 CORS preflight 가 걸려 막힌다
 * - Sec-Fetch-Site 가 cross-site 면 거절
 */
export function rejectUnsafe(req: Request): Response | null {
  if (req.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ error: 'invalid', message: '다른 사이트에서 보낸 요청은 받지 않아요.' }, { status: 403 });
  }
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return NextResponse.json({ error: 'invalid', message: '입력한 내용을 확인해 주세요.' }, { status: 415 });
  }
  return null;
}

/**
 * 경로의 slug. Next 가 이미 디코딩해 주는 경우가 많아, 한 번 더 풀어 보고 실패하면 받은 그대로 쓴다
 * (`%` 가 든 slug 를 두 번 풀다 404 를 내지 않게). 없는 글이면 서비스가 404 를 낸다.
 */
export function decodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** 본문이 JSON 이 아니면 undefined → zod 가 400 으로 돌려준다 */
export async function jsonBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

export function respond<T>(r: Result<T>) {
  return NextResponse.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
}
