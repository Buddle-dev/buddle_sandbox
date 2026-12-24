import { gameId, GAMES_SECRET_MIN, type GameEntry } from '@sandbox/game-catalog';

export interface ShareLink extends GameEntry {
  /** 공유하는 전체 주소 — 이 주소를 아는 사람은 로그인 없이 게임을 연다 */
  url: string;
}

/**
 * 카탈로그 → 공유 주소 목록. 서버에서만 부른다(비밀값 · node:crypto) — 결과만 클라이언트 컴포넌트에 props 로 넘긴다.
 * 비밀값이 없으면 null.
 */
export function shareLinks(catalog: readonly GameEntry[], secret: string | undefined, origin: string): ShareLink[] | null {
  if (!secret || secret.trim().length < GAMES_SECRET_MIN) return null;
  // 끝에 / 를 붙이지 않는다 — 이 앱(trailingSlash 없음)이 /games/<id>/ 를 /games/<id> 로 308 한 뒤 zone 으로 넘기므로, 슬래시 없는 쪽이 왕복 없는 주소다
  return catalog.map((g) => ({ ...g, url: `${origin}/games/${gameId(secret, g.slug, g.rev)}` }));
}

/**
 * 공유 주소의 출처. 운영에서는 항상 사이트 기본 주소(SITE.url)다 — 요청 헤더(Host · X-Forwarded-Host)는 보내는 쪽이 정할 수 있어 믿지 않는다.
 * 로컬 개발(localhost)일 때만 그 주소를 써서, 복사한 링크가 바로 열리게 한다.
 */
export function requestOrigin(headers: Headers, fallback: string): string {
  const host = (headers.get('host') ?? '').trim();
  return /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/i.test(host) ? `http://${host}` : fallback;
}
