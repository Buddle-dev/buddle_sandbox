import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

/**
 * 단독 개발용 설정(`npx nx dev game-space-kart`, 주소는 /). 배포 빌드는 apps/games/build.mjs 가
 * base=/games/<id>/ 를 주입해 돌린다 — 그래서 코드 안의 에셋 경로는 전부 import.meta.env.BASE_URL 기준이어야 한다.
 */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
})
