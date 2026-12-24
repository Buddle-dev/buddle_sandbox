# apps/games — 패키지 규칙

games zone. 카탈로그(`@sandbox/game-catalog`)의 게임을 `/games/<id>/` 아래 정적 파일로 모아 **메인 사이트와 따로 배포**한다. 태그 `scope:games type:app`.
메인 zone(`apps/web`)이 `/games/<id>/…` 를 여기로 rewrite 한다. `/games` 목록(소유자 전용)은 여기가 아니라 `apps/web` 에 있다 — 이쪽엔 서버가 없어 로그인 판정을 못 한다.

## 절대 규칙
1. **id 를 저장소 · 로그에 남기지 않는다.** 저장소가 공개다. id 는 `GAMES_ID_SECRET` 에서만 나온다. 빌드 로그에는 slug 만 찍는다. `.env.local` 은 커밋하지 않는다.
2. **출력 경로에 slug 를 쓰지 않는다.** JS · 모델 · 소리 전부 `dist/games/<id>/` 아래. slug 로 열리는 파일이 하나라도 있으면 비밀 링크가 무의미해진다(`tests/build-plan.test.ts` 가 잡는다).
3. `GAMES_ID_SECRET` 이 없으면 빌드는 실패해야 한다. 기본값 · 대체값을 넣지 않는다.
4. 응답 헤더의 SSOT 는 `vercel.json` 이다(noindex · no-referrer · CSP). Next 의 외부 rewrite 는 `apps/web/next.config.ts` 의 headers() 를 게임 응답에 붙이지 않는다(2026-12-23 로컬 실측) — 여기서 직접 보내야 한다. 로컬 미리보기(`vite.config.ts`)도 같은 값을 읽어 보낸다.
5. SPA 폴백 금지(`appType: 'mpa'`). 틀린 id 는 404 여야 한다. zone 루트와 `/games/` 만 예외로 빈 문서(200, noindex)를 준다 — 폴더 목록으로 id 가 보이는 것을 막는 자리다(`blankPages`).
6. 게임 화면은 **디자인 토큰 규칙의 예외**다. 게임은 자체 아트(색 · 글꼴)를 가진다. 대신 메인 사이트 코드(`scope:web`)를 import 할 수 없다(ESLint 경계).

7. **올리기 전에 게임 코드를 읽는다.** 게임은 메인 사이트와 같은 출처에서 실행된다. `fetch` · `XMLHttpRequest` · `WebSocket` · `document.cookie` · 외부 `<script>` 를 grep 해서 게임 자신의 에셋 말고 다른 곳과 통신하지 않는지 확인한다. CSP(`connect-src 'self'`)가 외부 전송은 막지만 같은 출처 요청은 막지 못한다. localStorage 키는 게임별 접두사(`sk-` 등)를 쓴다.

## 게임 추가
1. `apps/game-<slug>/` 프로젝트를 만든다(Vite 루트: `index.html` · `src/` · `public/`). `project.json` 태그 `scope:games type:feature`.
2. 코드 안의 에셋 주소는 전부 `import.meta.env.BASE_URL` 기준. `/models/x.glb` 처럼 `/` 로 시작하면 zone 에서 404 다. `index.html` 의 스크립트는 `./src/main.ts`.
3. `packages/game-catalog/src/catalog.ts` 에 한 줄, 여기 `package.json` dependencies 와 `project.json` implicitDependencies 에 추가.
4. `npx nx build games` → `npx nx preview games` 로 확인.

## 명령
```bash
npx nx build games     # dist/games/<id>/ (GAMES_ID_SECRET 필요 — 로컬은 apps/games/.env.local)
npx nx preview games   # :5190 — 운영과 같은 헤더로 dist 서빙
npx nx links games     # 공유 주소 출력(터미널에만 — 붙여 넣을 곳 주의)
npx nx test games
```
