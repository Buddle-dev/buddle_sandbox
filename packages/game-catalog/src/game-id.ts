import { createHmac } from 'node:crypto';

/**
 * 게임의 공개 주소 id — HMAC-SHA256(GAMES_ID_SECRET, "slug\nrev") 의 앞 22자(base64url, 132비트).
 *
 * 저장소가 공개라 id 를 파일에 적어 둘 수 없다. 비밀값은 env 에만 두고 여기서 계산한다.
 * web(목록의 공유 링크)과 games zone(빌드 출력 폴더)이 같은 비밀값으로 같은 id 를 낸다.
 * 서버 · 빌드 전용이다(node:crypto). 브라우저 번들에 넣지 않는다.
 */
export const GAME_ID_LENGTH = 22;
export const GAMES_SECRET_MIN = 32;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function gameId(secret: string, slug: string, rev: number): string {
  if (typeof secret !== 'string' || secret.trim().length < GAMES_SECRET_MIN) {
    throw new Error(`GAMES_ID_SECRET 이 없거나 ${GAMES_SECRET_MIN}자 미만입니다 (openssl rand -hex 32)`);
  }
  if (!SLUG.test(slug)) throw new Error(`게임 slug 는 kebab-case 여야 합니다: ${slug}`);
  if (!Number.isInteger(rev) || rev < 1) throw new Error(`rev 는 1 이상의 정수여야 합니다: ${rev}`);
  // slug 에 줄바꿈이 올 수 없으므로 "a1"+1 과 "a"+11 이 같은 입력이 되지 않는다
  return createHmac('sha256', secret.trim()).update(`${slug}\n${rev}`).digest('base64url').slice(0, GAME_ID_LENGTH);
}

/** games zone 안에서 그 게임이 놓이는 경로. Vite 의 base 이자 공유 링크의 path */
export function gameBase(id: string): string {
  return `/games/${id}/`;
}
