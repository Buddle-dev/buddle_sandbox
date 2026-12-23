import { gameId } from '@sandbox/game-catalog';

import { requestOrigin, shareLinks } from './links';

const SECRET = 'test-secret-0123456789abcdef-0123456789';
const CATALOG = [{ slug: 'space-kart', title: '별똥별 그랑프리', summary: '설명', rev: 1 }];

describe('shareLinks', () => {
  it('게임마다 공유 주소(출처 + /games/<id>, 끝 슬래시 없음)를 만든다', () => {
    const links = shareLinks(CATALOG, SECRET, 'https://buddle.it.kr');
    expect(links).toEqual([
      { slug: 'space-kart', title: '별똥별 그랑프리', summary: '설명', rev: 1, url: `https://buddle.it.kr/games/${gameId(SECRET, 'space-kart', 1)}` },
    ]);
  });

  it('비밀값이 없으면 null — 화면이 「비밀값을 넣어 주세요」를 보인다', () => {
    expect(shareLinks(CATALOG, undefined, 'https://buddle.it.kr')).toBeNull();
    expect(shareLinks(CATALOG, 'short', 'https://buddle.it.kr')).toBeNull();
  });
});

describe('requestOrigin', () => {
  const h = (o: Record<string, string>) => new Headers(o);
  const SITE = 'https://buddle.it.kr';

  it('로컬 개발이면 그 주소를 쓴다', () => {
    expect(requestOrigin(h({ host: 'localhost:3000' }), SITE)).toBe('http://localhost:3000');
    expect(requestOrigin(h({ host: '127.0.0.1:3100' }), SITE)).toBe('http://127.0.0.1:3100');
  });

  it('그 밖에는 요청 헤더를 믿지 않고 사이트 기본 주소를 쓴다 (qa 2026-12-23: X-Forwarded-Host 로 목록의 주소가 바뀌었다)', () => {
    expect(requestOrigin(h({}), SITE)).toBe(SITE);
    expect(requestOrigin(h({ host: 'evil.example' }), SITE)).toBe(SITE);
    expect(requestOrigin(h({ host: 'localhost:3000', 'x-forwarded-host': 'evil.example' }), SITE)).toBe('http://localhost:3000');
    expect(requestOrigin(h({ host: 'buddle.it.kr', 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'http' }), SITE)).toBe(SITE);
    expect(requestOrigin(h({ host: 'localhost.evil.example' }), SITE)).toBe(SITE);
  });
});
