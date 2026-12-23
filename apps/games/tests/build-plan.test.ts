import { gameId } from '@sandbox/game-catalog'

import { buildPlan } from '../src/build-plan.ts'

const SECRET = 'test-secret-0123456789abcdef-0123456789'
const CATALOG = [
  { slug: 'space-kart', title: 'A', summary: 'a', rev: 1 },
  { slug: 'memo-game', title: 'B', summary: 'b', rev: 3 },
]
const opts = { repoRoot: '/repo', distDir: '/repo/apps/games/dist' }

describe('buildPlan', () => {
  it('게임마다 id · base · 소스 폴더 · 출력 폴더를 정한다', () => {
    const plan = buildPlan(CATALOG, SECRET, opts)
    const id = gameId(SECRET, 'space-kart', 1)
    expect(plan[0]).toEqual({
      slug: 'space-kart',
      id,
      base: `/games/${id}/`,
      root: '/repo/apps/game-space-kart',
      outDir: `/repo/apps/games/dist/games/${id}`,
    })
    expect(plan[1].id).toBe(gameId(SECRET, 'memo-game', 3))
  })

  it('출력 경로 어디에도 slug 가 없다 — slug 로는 아무것도 열리지 않는다', () => {
    for (const p of buildPlan(CATALOG, SECRET, opts)) {
      expect(p.base).not.toContain(p.slug)
      expect(p.outDir.slice(opts.distDir.length)).not.toContain(p.slug)
    }
  })

  it('비밀값이 없으면 계획을 만들지 않는다', () => {
    expect(() => buildPlan(CATALOG, undefined, opts)).toThrow(/GAMES_ID_SECRET/)
    expect(() => buildPlan(CATALOG, 'short', opts)).toThrow(/GAMES_ID_SECRET/)
  })

  it('slug 가 겹치면 던진다', () => {
    expect(() => buildPlan([CATALOG[0], CATALOG[0]], SECRET, opts)).toThrow(/겹칩니다/)
  })
})
