# apps/game-space-kart — 패키지 규칙

「별똥별 그랑프리」. Vite + three.js 정적 SPA. 2026-12-23 `~/Documents/space-kart` 에서 옮겼다. 태그 `scope:games type:feature`.
배포는 `apps/games`(zone)가 `base=/games/<id>/` 로 빌드한다. 구조 · 조작은 `README.md`.

## 규칙
1. 에셋 주소는 `import.meta.env.BASE_URL` 기준(`src/audio.ts` · `src/view/assets.ts`). `/` 로 시작하는 주소를 쓰지 않는다.
2. `three` 0.188 + `postprocessing` 6.39.6 은 원본에서 검증한 조합이다. postprocessing 의 peer 범위(`< 0.188`)와 어긋나 루트 `package.json` 의 `overrides` 로 맞췄다 — 한쪽만 올리지 않는다.
3. 디자인 토큰 규칙의 예외(게임 자체 아트). `src/style.css` 의 색은 그대로 둔다.
4. `src/sim/` 은 화면 코드에 의존하지 않는다 — `test/sim.ts` 가 Node 에서 레이스 9판을 돌린다.

## 명령
```bash
npx nx dev game-space-kart     # :5180 단독 실행
npx nx test game-space-kart    # node test/sim.ts
```
