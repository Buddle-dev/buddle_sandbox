# 폴더 구조 설명서 (SSOT)

> 모든 세션·문서·스킬은 이 파일의 이름을 따른다. 폴더를 새로 만들면 여기부터 고친다.
> 공용 패키지 폴더는 **`packages/`** 다. Nx 문서의 `libs/` 는 관례일 뿐 내장 이름이 아니며, 이 리포는 쓰지 않는다 (2026-10-20 결정).

## Depth 규칙

| depth | 무엇이 오는가 | 예 |
|---|---|---|
| 0 루트 | 모노레포 설정 + 규칙 문서만. 소스 코드 없음 | `nx.json` `package.json` `tsconfig.base.json` `eslint.config.mjs` `lefthook.yml` `CLAUDE.md` `design.md` |
| 1 | 세 종류의 폴더만: `apps/`(배포 단위) · `packages/`(공용 패키지) · `docs/`(문서) · `tools/`(Nx generator, 추후) · `.claude/`(에이전트 설정) | |
| 2 | **Nx 프로젝트 1개 = 폴더 1개.** `project.json` + `package.json` + `CLAUDE.md` 가 있어야 한다 | `packages/ui` `packages/tokens` `apps/web`(추후) |
| 3 | 프로젝트 내부 표준 구역: `src/` `tests/` `.storybook/` | |
| 4+ | `src/` 아래 역할별 폴더. 파일명은 kebab-case | `src/components/button.tsx` |

- **한 프로젝트 안에서 depth 5 를 넘기지 않는다** (`packages/ui/src/components/button.tsx` = 4). 더 깊어지면 패키지를 쪼갠다.
- 테스트·스토리는 구현 파일 옆에 둔다: `button.tsx` `button.test.tsx` `button.stories.tsx`. 공용 테스트 설정만 `tests/`.
- 패키지 이름(npm)은 `@sandbox/<폴더명>`. import 는 `@sandbox/ui`, `@sandbox/ui/components/button`, CSS 는 `@sandbox/tokens/index.css`.
- 경계 태그(`project.json` `tags`)는 필수: `scope:web|games|ui|shared` + `type:app|feature|ui|util`. 없으면 ESLint 경계 규칙이 조용히 통과한다.

## 현재 트리 (2026-11-01, depth 4까지)

```
buddle_sandbox/
├─ CLAUDE.md                     루트 규칙 (모든 세션이 읽음)
├─ design.md                     디자인 시스템 v0.2 스펙 (토큰 SSOT 문서)
├─ sandbox-roadmap.md            Phase 0~5 로드맵
├─ nx.json · package.json · package-lock.json · tsconfig.base.json
├─ eslint.config.mjs             @nx/enforce-module-boundaries (scope/type)
├─ lefthook.yml                  pre-commit: affected lint/test/typecheck · pre-push: build
├─ .nvmrc                        24
│
├─ .claude/
│  ├─ agents/qa-verifier.md      독립 검증자 (완료 판정 주체)
│  ├─ skills/new-component/SKILL.md   /new-component 절차
│  ├─ launch.json                storybook-ui (브라우저 프리뷰)
│  └─ settings.local.json
│
├─ docs/
│  ├─ structure.md               ← 이 문서
│  ├─ state/handoff.md           상태 원장 (Phase 결과·결정·미룬 것)
│  └─ handoff/
│     ├─ blog-calendar/          Claude Design 핸드오프 번들 (/blog · /calendar)
│  ├─ architecture.md            배포 호스트 · 서버 계층(Supabase vs 백엔드) · 캘린더 동기화/업종 라벨 마스킹 아키텍처 메모 (2026-11-02)
│     │  ├─ README.md → SCREENS.md → STATES.md → DATA.md → PROMPT.md
│     │  └─ wireframes/          Wireframes.dc.html (참고용, 코드 복사 금지)
│     └─ landing-v2/             랜딩 v2 교체 번들 (/ 도메인 루트)
│        ├─ README.md → PROMPT.md
│        └─ design/              Profile.dc.html (참고용, 코드 복사 금지)
│
├─ packages/                     공용 패키지 (@sandbox/*)
│  ├─ schema/                    @sandbox/schema — 브라우저 ↔ 서버 계약(zod). 댓글 입력 · 응답 · 오류 코드 · threadComments (scope:shared type:util)
│  │  ├─ CLAUDE.md · project.json · package.json · tsconfig.json · vite.config.ts
│  │  ├─ src/comment.ts · index.ts
│  │  └─ tests/comment.test.ts
│  ├─ game-catalog/              @sandbox/game-catalog — 게임 목록(slug · 제목 · rev) + 비밀 링크 id 계산(HMAC). web 목록과 zone 빌드가 공유 (scope:shared type:util, 2026-12-23)
│  │  ├─ CLAUDE.md · project.json · package.json · tsconfig.json · vite.config.ts
│  │  ├─ src/catalog.ts · game-id.ts · index.ts
│  │  └─ tests/game-id.test.ts
│  ├─ tokens/                    @sandbox/tokens — design.md → CSS 변수 + Tailwind @theme (scope:shared type:util)
│  │  ├─ CLAUDE.md · README.md · project.json · package.json · tsconfig.json · vite.config.ts
│  │  ├─ src/
│  │  │  ├─ index.css            진입점: 폰트 → tailwind → variant → 3 레이어 → 레이아웃 변수
│  │  │  ├─ primitives.css       원시 팔레트 (유일하게 hex 를 가짐)
│  │  │  ├─ semantic.css         의미 토큰, 라이트/다크 3블록 (키 패리티)
│  │  │  └─ theme.css            Tailwind @theme inline / @theme
│  │  └─ tests/
│  │     ├─ fixtures/expected-tokens.ts   design.md 표의 기대값 (계약 기준)
│  │     └─ tokens.contract.test.ts       계약 테스트 122개
│  │
│  └─ ui/                        @sandbox/ui — shadcn 기반 공용 컴포넌트 (scope:ui type:ui)
│     ├─ CLAUDE.md · components.json · project.json · package.json · tsconfig.json · vite.config.ts
│     ├─ .storybook/main.ts · preview.tsx    Storybook 10 (테마 토글, 뷰포트 390/768/1280/1440)
│     ├─ src/
│     │  ├─ index.ts             배럴 export
│     │  ├─ styles.css           토큰 import + glass 유틸리티 + 모션 키프레임 (앱은 이 한 줄만 import)
│     │  ├─ components/          *.tsx · *.test.tsx · *.stories.tsx 나란히 (22개 컴포넌트)
│     │  ├─ hooks/               use-media-query · use-delayed-visible · use-scrolled
│     │  ├─ lib/utils.ts         cn (tailwind-merge 토큰 테마 확장)
│     │  ├─ stories/matrix.tsx   스토리 공용 헬퍼
│     │  └─ test-utils/class-rules.ts   className 규칙 강제 (transition-all·hover:·hex 금지)
│     └─ tests/setup.ts          jsdom 폴리필
│
├─ apps/
│  └─ web/                       @sandbox/web — Next.js 16 App Router (scope:web type:app)
│     ├─ CLAUDE.md · project.json · package.json · next.config.ts · tsconfig.json · postcss.config.mjs · vite.config.ts
│     ├─ app/                    라우트(서버 컴포넌트): layout.tsx(Ambient + Shell) · shell.tsx · page.tsx(/) · blog/ · calendar/ · write/[[...id]](에디터 게이트, 기본 404) · globals.css
│     │                          검색 · GEO: robots.ts · sitemap.ts · manifest.ts · rss.xml/ · llms.txt/ · og.png/(기본 OG 이미지) — 전부 빌드 때 정적 생성
│     ├─ public/hero/            glaze-loop.mp4 · glaze-poster.jpg (Claude Design 캔버스 아트보드 D)
│     ├─ src/landing/            랜딩 v2 전용
│     │  ├─ content/landing.ts   내용 SSOT (2026-10 공개용 이력서)
│     │  ├─ scroll/              progress.ts · store.ts · scroll-driver.tsx(네이티브 스크롤 → 스토어) · scroll-progress-bar.tsx
│     │  ├─ observe/             use-in-view.ts · use-word-progress.ts · section-indicator.tsx · pointer-spot.tsx(커서 스포트라이트)
│     │  ├─ filter/store.ts      강의 필터 상태(산업군 막대 ↔ 강의 이력 공유, useSyncExternalStore)
│     │  ├─ fx/                  words · bars · shards · sparkline(+스크럽) · carousel · course-filter · magnet · hero-fade · latest · dissolve · intro · meta (순수 함수 + 테스트; deck 은 v2.1, tilt 는 v3, stack 은 2026-12-23 에서 제거)
│     │  ├─ sections/            section.tsx(래퍼, layout stack|split) + 10개 섹션 + intro(히어로 뒤 문장 블록, 섹션 아님) · meta-label + use-count-up · use-magnetic
│     ├─ src/errors/             오류 화면(404 · 500): copy(문구 · 문의 메일) · status-page(배치) · error-status(500 본문)
│     ├─ src/seo/                site(SITE · 절대 URL SSOT) · metadata(canonical · OG · 트위터 · 소유 확인 env) · json-ld(schema.org) · rss · llms · token-colors(OG 용 토큰 읽기)
│     ├─ src/shell/              palette-items.ts(⌘K 항목, 순수 함수) · clipboard.ts — 세 라우트 공통. 조립은 app/command-palette.tsx
│     │  └─ landing.tsx          컴포지션
│     ├─ proxy.ts                세션 쿠키 갱신(Next 16 middleware 후속). matcher: /games · /write · /login
│     ├─ src/auth/               소유자 로그인: config · owner · safe-next · session(server-only)
│     ├─ src/games/              /games 목록: links(공유 주소) · rewrites(zone rewrite) · game-list
│     ├─ src/calendar/           schedule.ts(마스킹된 공개 일정 데이터) · month.ts(월 그리드 · 펼치기 · 통계, 순수 함수) · calendar-view.tsx
│     ├─ src/blog/               types(PostSource) · posts(파일 원본 · 요약) · posts-filter(순수, 클라이언트 공용) · render(마크다운 → React, shiki) · blog-index · toc · format
│     │  └─ editor/            노션식 에디터(꺼 둠, /write 전용 동적 import): access · can-write(server-only) · draft · autosave · store(IndexedDB) · templates · extensions · slash-items · slash-command · block-ops · block-handle · bubble-toolbar · property-panel · editor-app · editor-loader
│     │  └─ comments/          익명 댓글: service(검증 → DB → HTTP) · config(env 게이트) · supabase-db(server-only) · server(라우트 조립) · api · comments-section(UI)
│     ├─ content/posts/          블로그 글 원본(.md, 84편 — velog 에서 옮김). 에디터를 켜면 Supabase posts 로 넘어간다
│     ├─ public/status/          오류 화면 그림(Fluent Emoji 3D → WebP) + LICENSE.txt(MIT 고지)
│     ├─ public/blog/img/        글 이미지(velog CDN 에서 복사, 파일명 = URL 해시)
│     └─ tests/setup.ts          jsdom 폴리필 (window 가 없는 node 환경 테스트도 허용)
│
├─ apps/
│  └─ web/                       @sandbox/web — Next.js 16 App Router (scope:web type:app)
│     ├─ CLAUDE.md · project.json · package.json · next.config.ts · tsconfig.json · postcss.config.mjs · vite.config.ts
│     ├─ app/                    라우트(서버 컴포넌트): layout.tsx(Ambient + Shell) · shell.tsx · page.tsx(/) · blog/ · calendar/ · globals.css
│     ├─ src/landing/            랜딩 전용
│     │  ├─ content/landing.ts   내용 SSOT (이력서 기반)
│     │  ├─ scroll/              progress.ts(순수 함수·키프레임) · store.ts · scroll-driver.tsx(Lenis)
│     │  ├─ observe/use-in-view.ts
│     │  ├─ sections/            section.tsx(래퍼) + 섹션 9개 + use-count-up.ts
│     │  └─ landing.tsx          컴포지션
│     └─ tests/setup.ts
│
├─ apps/
│  ├─ games/                     @sandbox/games — games zone 조립. 메인과 따로 배포되는 정적 사이트 (scope:games type:app, 2026-12-23)
│  │  ├─ CLAUDE.md · README.md(운영 켜는 절차) · project.json · package.json · tsconfig.json
│  │  ├─ build.mjs               카탈로그 → 게임별 vite build(base=/games/<id>/) → dist/games/<id>/
│  │  ├─ vercel.json             zone 응답 헤더 SSOT(noindex · no-referrer · CSP · 캐시)
│  │  ├─ vite.config.ts          Vitest + `vite preview`(:5190, SPA 폴백 없음, vercel.json 헤더 재사용)
│  │  ├─ src/build-plan.ts       순수 함수: 카탈로그 + 비밀값 → 빌드 목록
│  │  └─ tests/build-plan.test.ts · vercel-headers.test.ts
│  └─ game-space-kart/           @sandbox/game-space-kart — 「별똥별 그랑프리」 Vite + three.js SPA (scope:games type:feature, 2026-12-23)
│     ├─ CLAUDE.md · README.md · project.json · package.json · tsconfig.json · vite.config.ts · index.html
│     ├─ src/                    main · hud · audio · style.css · sim/(track · race — 화면 무관) · view/(three.js)
│     ├─ public/models/*.glb · public/audio/*.ogg   (CC0)
│     └─ test/sim.ts             Node 로 레이스 9판 규칙 검증
│
├─ docs/archive/velog/          velog 공개 글 90편 원문(.md + index.json) — 블로그 이전의 가져오기 원본 · 백업. `tools/import-velog.mjs` 가 만든다
└─ tools/
   ├─ import-velog.mjs           velog 공개 글 → docs/archive/velog (멱등)
   ├─ migrate-velog.mjs          docs/archive/velog → apps/web/content/posts + public/blog/img (일회성 · 멱등)
   └─ capture-landing.mjs        Playwright 캡처(1280/390 × 스크롤 단계) — dev 서버 필요
```

## 앞으로 생길 폴더 (예약)

| 경로 | 역할 | 태그 |
|---|---|---|
| `apps/web/` (생성됨) | 랜딩 `/` + 블로그 `/blog` + 캘린더 `/calendar`. Step 2~5 에서 `lib/supabase/`, `template.tsx` 추가 | `scope:web` `type:app` |
| `apps/web-e2e/` | Playwright | `scope:web` `type:app` |
| `packages/schema/` (생성됨, 2026-12-03) | zod 스키마 (프론트/서버 공유). 지금은 댓글 계약 | `scope:shared` `type:util` |
| `apps/game-<slug>/` | 게임 하나 = 프로젝트 하나(프로젝트 안 depth 5 규칙 때문에 zone 안에 넣지 않는다). 추가 절차는 `apps/games/CLAUDE.md` | `scope:games` `type:feature` |
| `packages/utils/` | 순수 유틸 | `scope:shared` `type:util` |
| `supabase/` (생성됨, 2026-12-03) | 루트. `migrations/*.sql` · `tests/*.test.sql`(pgTAP) · `config.jsonc` · README(운영 켜는 절차). CLI 는 루트 devDependency `supabase` | (Nx 프로젝트 아님) |
| `tools/` (생성됨) | 스크립트(캡처 등), 추후 Nx generators | — |

## 추적하지 않는 것

`node_modules/` `.nx/` `dist/`(Storybook 산출물 `dist/storybook/ui`) `.idea/` `docs/*.zip`(추출본이 `docs/handoff/` 에 있음)
