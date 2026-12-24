import { gamesRewrites, gamesZoneOrigin } from './rewrites';

describe('gamesZoneOrigin', () => {
  it('http(s) 출처만 받고 끝의 슬래시 · 경로는 버린다', () => {
    expect(gamesZoneOrigin({ GAMES_ZONE_URL: 'https://games-zone.example.app/' })).toBe('https://games-zone.example.app');
    expect(gamesZoneOrigin({ GAMES_ZONE_URL: 'http://localhost:5190' })).toBe('http://localhost:5190');
    expect(gamesZoneOrigin({ GAMES_ZONE_URL: 'https://z.example/some/path' })).toBe('https://z.example');
  });

  it('없거나 이상한 값이면 null', () => {
    expect(gamesZoneOrigin({})).toBeNull();
    expect(gamesZoneOrigin({ GAMES_ZONE_URL: 'games.example' })).toBeNull();
    expect(gamesZoneOrigin({ GAMES_ZONE_URL: 'ftp://z.example' })).toBeNull();
  });
});

describe('gamesRewrites', () => {
  it('zone 주소가 없으면 rewrite 도 없다 — /games/<id> 는 404', () => {
    expect(gamesRewrites({})).toEqual([]);
  });

  it('/games/<id>/… 만 zone 으로 보낸다. /games 자체(목록)는 보내지 않는다', () => {
    const rules = gamesRewrites({ GAMES_ZONE_URL: 'https://z.example' });
    expect(rules.map((r) => r.source)).toEqual(['/games/:id', '/games/:id/:path*']);
    expect(rules[0].destination).toBe('https://z.example/games/:id/');
    expect(rules[1].destination).toBe('https://z.example/games/:id/:path*');
  });
});

describe('robots.txt', () => {
  it('목록(/games)만 막고 게임 주소(/games/<id>)는 막지 않는다 — 막으면 크롤러가 noindex 헤더를 읽지 못해 주소가 색인에 남을 수 있다', async () => {
    const { default: robots } = await import('../../app/robots');
    const rules = robots().rules as { disallow: string[] };
    expect(rules.disallow).toContain('/games$');
    expect(rules.disallow).not.toContain('/games');
  });
});
