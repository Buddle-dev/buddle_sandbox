import { join } from 'node:path'

import { gameBase, gameId, type GameEntry } from '@sandbox/game-catalog'

export interface BuildTarget {
  slug: string
  id: string
  /** Vite base — 게임 안의 모든 에셋 주소가 이 아래로 간다 */
  base: string
  /** 게임 소스 폴더 apps/game-<slug> */
  root: string
  /** dist/games/<id> */
  outDir: string
}

export interface PlanOptions {
  repoRoot: string
  distDir: string
}

/**
 * 빈 문서를 둘 자리 — 틀린 주소(404.html)와, 폴더 목록이 뜰 수 있는 두 곳(zone 루트 · /games/).
 * 호스트의 Directory Listing 이 켜져 있으면 index 없는 폴더는 안의 폴더 이름(= 게임 id)을 그대로 보여 준다. 설정에 기대지 않고 파일로 막는다.
 */
export function blankPages(distDir: string): string[] {
  return [join(distDir, '404.html'), join(distDir, 'index.html'), join(distDir, 'games', 'index.html')]
}

/**
 * 카탈로그 → 빌드 목록. 순수 함수(파일을 건드리지 않는다).
 * 비밀값이 없으면 gameId 가 던진다 — id 없이(= 추측 가능한 주소로) 배포되는 일을 빌드 단계에서 막는다.
 */
export function buildPlan(catalog: readonly GameEntry[], secret: string | undefined, { repoRoot, distDir }: PlanOptions): BuildTarget[] {
  const seen = new Set<string>()
  return catalog.map(({ slug, rev }) => {
    if (seen.has(slug)) throw new Error(`게임 slug 가 겹칩니다: ${slug}`)
    seen.add(slug)
    const id = gameId(secret as string, slug, rev)
    return { slug, id, base: gameBase(id), root: join(repoRoot, 'apps', `game-${slug}`), outDir: join(distDir, 'games', id) }
  })
}
