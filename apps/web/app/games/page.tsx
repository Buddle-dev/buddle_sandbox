import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { catalog } from '@sandbox/game-catalog';
import { Button } from '@sandbox/ui';

import { authConfig } from '../../src/auth/config';
import { isOwner } from '../../src/auth/session';
import { GameList } from '../../src/games/game-list';
import { requestOrigin, shareLinks } from '../../src/games/links';
import { gamesZoneOrigin } from '../../src/games/rewrites';
import { SITE } from '../../src/seo/site';

export const metadata: Metadata = { title: '게임', robots: { index: false, follow: false } };

/** 요청마다 판정한다(정적 생성 금지) — 접근 조건이 로그인 세션에 달려 있다 */
export const dynamic = 'force-dynamic';

/**
 * 게임 목록 — 소유자 전용. 소유자가 아니면 존재를 드러내지 않도록 404(/write 와 같다).
 * 게임 자체는 여기가 아니라 /games/<id> (games zone, 정적)에 있고, 그 주소를 아는 사람은 로그인 없이 연다.
 * 이 화면은 그 주소를 계산해 보여 주는 곳이다 — id 는 저장소에 없고 GAMES_ID_SECRET 으로만 나온다.
 */
export default async function GamesPage() {
  if (!(await isOwner())) notFound();
  const links = shareLinks(catalog, process.env.GAMES_ID_SECRET, requestOrigin(await headers(), SITE.url));
  const zone = gamesZoneOrigin();

  return (
    <div className="mx-auto flex w-full max-w-landing flex-col gap-10 px-4 pt-14 pb-24 medium:px-8 medium:pt-20">
      <header className="flex flex-col gap-4">
        <h1 className="text-h1 text-fg-default medium:text-display">게임</h1>
        <p className="max-w-content text-body-lg text-fg-body">
          강의에서 쓰는 게임이에요. 아래 주소를 받은 사람은 로그인 없이 바로 들어옵니다. 이 목록은 나만 봅니다.
        </p>
        {zone ? null : (
          <p role="status" className="max-w-content text-body font-semibold text-fg-body">
            게임 서버 주소(GAMES_ZONE_URL)가 아직 없어요. 지금은 아래 주소를 열어도 404 가 나옵니다.
          </p>
        )}
      </header>
      {links ? (
        <GameList links={links} />
      ) : (
        <p role="status" className="max-w-content text-body-lg text-fg-body">
          주소를 만들 비밀값(GAMES_ID_SECRET)이 없어요. 넣는 방법은 apps/games/README.md 에 있어요.
        </p>
      )}
      <p className="max-w-content text-body text-fg-muted">
        공유한 주소를 막으려면 packages/game-catalog 에서 그 게임의 rev 를 1 올리고 다시 배포하세요.
      </p>
      {authConfig() ? (
        <form action="/api/auth/logout" method="post">
          <Button type="submit" variant="ghost" size="sm">
            로그아웃
          </Button>
        </form>
      ) : null}
    </div>
  );
}
