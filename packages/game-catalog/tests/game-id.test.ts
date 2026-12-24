import { catalog, findGame, gameBase, gameId, GAME_ID_LENGTH } from '../src/index.ts';

// openssl 로 따로 계산한 값: printf 'space-kart\n1' | openssl dgst -sha256 -hmac 000…(32자) -binary | base64url 앞 22자
const VECTOR = 'pCLP1zsyhuRZ8VVDzGmAKh';
const SECRET = 'test-secret-0123456789abcdef-0123456789';

describe('gameId', () => {
  it('같은 입력이면 같은 id 를 낸다', () => {
    expect(gameId(SECRET, 'space-kart', 1)).toBe(gameId(SECRET, 'space-kart', 1));
  });

  it('22자 base64url 이다 — 주소에 그대로 쓸 수 있다', () => {
    const id = gameId(SECRET, 'space-kart', 1);
    expect(id).toHaveLength(GAME_ID_LENGTH);
    expect(id).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it('rev · slug · secret 중 하나만 달라도 다른 id 다', () => {
    const base = gameId(SECRET, 'space-kart', 1);
    expect(gameId(SECRET, 'space-kart', 2)).not.toBe(base);
    expect(gameId(SECRET, 'space-kar', 1)).not.toBe(base);
    expect(gameId(SECRET + 'x', 'space-kart', 1)).not.toBe(base);
  });

  it('slug 와 rev 의 경계가 섞이지 않는다 (a:1 + 1 ≠ a + 11)', () => {
    expect(gameId(SECRET, 'a1', 1)).not.toBe(gameId(SECRET, 'a', 11));
  });

  it('비밀값이 없거나 32자 미만이면 던진다 — 추측 가능한 id 로 배포되지 않게', () => {
    expect(() => gameId('', 'space-kart', 1)).toThrow(/GAMES_ID_SECRET/);
    expect(() => gameId('short', 'space-kart', 1)).toThrow(/GAMES_ID_SECRET/);
    expect(() => gameId(undefined as unknown as string, 'space-kart', 1)).toThrow(/GAMES_ID_SECRET/);
  });

  it('slug 형식과 rev 를 검사한다', () => {
    const s = SECRET;
    expect(() => gameId(s, 'Space Kart', 1)).toThrow();
    expect(() => gameId(s, 'space-kart', 0)).toThrow();
    expect(() => gameId(s, 'space-kart', 1.5)).toThrow();
  });

  it('알려진 벡터 — 입력 구성(slug + 줄바꿈 + rev)이나 길이를 바꾸면 배포된 링크가 전부 바뀐다', () => {
    // 테스트 전용 비밀값의 결과다. 운영 id 가 아니다
    expect(gameId('0'.repeat(32), 'space-kart', 1)).toBe(VECTOR);
  });
});

describe('gameBase', () => {
  it('앞뒤 슬래시가 붙은 zone 경로다', () => {
    expect(gameBase('abc')).toBe('/games/abc/');
  });
});

describe('catalog', () => {
  it('slug 가 겹치지 않고 kebab-case 다', () => {
    const slugs = catalog.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('rev 는 1 이상의 정수, 제목 · 설명이 있다', () => {
    for (const g of catalog) {
      expect(Number.isInteger(g.rev) && g.rev >= 1).toBe(true);
      expect(g.title.length).toBeGreaterThan(0);
      expect(g.summary.length).toBeGreaterThan(0);
    }
  });

  it('카트 게임이 들어 있다', () => {
    expect(findGame('space-kart')?.title).toBe('별똥별 그랑프리');
    expect(findGame('nope')).toBeUndefined();
  });
});
