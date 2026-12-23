/**
 * 게임 목록 — 저장소에 남는 것은 slug 뿐이다. 공개 주소의 id 는 여기 없다(game-id.ts 가 env 비밀값으로 계산한다).
 *
 * 게임을 올리려면: apps/game-<slug>/ 프로젝트를 만들고 여기에 한 줄을 넣는다.
 * 공유한 링크를 폐기하려면: 그 게임의 rev 를 1 올리고 다시 배포한다(옛 주소는 404 가 된다).
 */
export interface GameEntry {
  /** 폴더 이름 apps/game-<slug> 과 같다. kebab-case */
  slug: string;
  title: string;
  /** 목록에 보이는 한 줄 설명 */
  summary: string;
  /** 링크 세대. 올리면 그 게임의 id 가 바뀐다 */
  rev: number;
}

export const catalog: readonly GameEntry[] = [
  {
    slug: 'space-kart',
    title: '별똥별 그랑프리',
    summary: '무지개 다리를 건너는 만화풍 3D 우주 카트 레이스. 키보드 · 게임패드.',
    rev: 1,
  },
];

export function findGame(slug: string): GameEntry | undefined {
  return catalog.find((g) => g.slug === slug);
}
