/**
 * games zone 으로 보내는 rewrite — next.config.ts 가 쓴다. 순수 함수.
 *
 * /games            → 이 앱(소유자 전용 목록, app/games/page.tsx)
 * /games/<id>/…     → GAMES_ZONE_URL 의 정적 파일(apps/games). id 가 틀리면 zone 이 404 를 준다
 *
 * GAMES_ZONE_URL 이 없으면 규칙을 만들지 않는다 → /games/<id> 는 404. env 는 빌드 때 읽힌다(바꾸면 재배포).
 */
type Env = Record<string, string | undefined>;

export function gamesZoneOrigin(env: Env = process.env): string | null {
  const raw = env.GAMES_ZONE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
  } catch {
    return null;
  }
}

export function gamesRewrites(env: Env = process.env): { source: string; destination: string }[] {
  const origin = gamesZoneOrigin(env);
  if (!origin) return [];
  return [
    { source: '/games/:id', destination: `${origin}/games/:id/` },
    { source: '/games/:id/:path*', destination: `${origin}/games/:id/:path*` },
  ];
}
