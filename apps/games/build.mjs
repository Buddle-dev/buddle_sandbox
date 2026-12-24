// games zone 빌드 — 카탈로그의 게임을 하나씩 base=/games/<id>/ 로 빌드해 dist/games/<id>/ 에 모은다.
//   node build.mjs          빌드
//   node build.mjs --links  빌드하지 않고 공유 주소만 출력(소유자용. 출력에 id 가 들어 있으니 로그에 남기지 않는다)
// GAMES_ID_SECRET 이 없으면 실패한다. Node 24 의 타입 스트리핑으로 .ts 를 직접 읽는다.
import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { catalog } from '@sandbox/game-catalog'

import { blankPages, buildPlan } from './src/build-plan.ts'

const here = dirname(fileURLToPath(import.meta.url))
// 로컬 편의 — apps/games/.env.local(커밋하지 않는다)이 있으면 읽는다. 배포 환경은 호스트의 env 를 쓴다
if (!process.env.GAMES_ID_SECRET && existsSync(join(here, '.env.local'))) process.loadEnvFile(join(here, '.env.local'))
const repoRoot = resolve(here, '../..')
const distDir = join(here, 'dist')

let plan
try {
  plan = buildPlan(catalog, process.env.GAMES_ID_SECRET, { repoRoot, distDir })
} catch (e) {
  console.error(`games zone: ${e.message}`)
  process.exit(1)
}

if (process.argv.includes('--links')) {
  const origin = (process.env.SITE_ORIGIN ?? 'https://buddle.it.kr').replace(/\/$/, '')
  for (const t of plan) console.log(`${t.slug}\t${origin}/games/${t.id}`)
  process.exit(0)
}

const { build } = await import('vite')

// 통째로 지우고 다시 만든다 — rev 를 올려 폐기한 옛 id 폴더가 남지 않게
await rm(distDir, { recursive: true, force: true })
await mkdir(distDir, { recursive: true })

for (const t of plan) {
  if (!existsSync(join(t.root, 'index.html'))) {
    console.error(`games zone: ${t.slug} 의 소스가 없습니다 (${t.root}/index.html)`)
    process.exit(1)
  }
  // 로그에는 slug 만 남긴다 — 빌드 로그는 id 를 숨겨야 하는 곳이다
  console.log(`games zone: ${t.slug} 빌드`)
  await build({
    root: t.root,
    base: t.base,
    logLevel: 'warn',
    build: { outDir: t.outDir, emptyOutDir: true },
  })
}

// zone 루트와 틀린 주소는 아무것도 알려 주지 않는다
const blank = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><title>404</title><p>찾을 수 없는 주소입니다.</p></html>\n'
await mkdir(join(distDir, 'games'), { recursive: true })
for (const file of blankPages(distDir)) await writeFile(file, blank)
console.log(`games zone: ${plan.length}개 게임 → dist/`)
