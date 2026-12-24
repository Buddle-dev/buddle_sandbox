# apps/web — 패키지 규칙

Next.js 16 App Router. 메인 zone: `/` 랜딩 · `/blog` 블로그 · `/calendar` 교육 일정 · `/games` 게임 목록(소유자 전용). 태그 `scope:web type:app`.

> **랜딩 v2 적용 완료 (2026-11-01).** 스펙 `docs/handoff/landing-v2/README.md`, 디자인 참고물 `design/Profile.dc.html`(코드 복사 금지). 결과·결정은 `docs/state/handoff.md` "Phase 2b 결과".
> **v2.1 slash 모션 (2026-11-08).** slash.page 역설계 4기법(히어로 광선·타이포 / 숫자 스파크라인 / 강의 행+캐럿 / 멘토링 sticky 스택 — 2026-12-23 스크롤 캐러셀로 교체)을 토큰·`fx/` 순수 함수로 이식. 표·결정은 README "v2.1" 절, 결과는 handoff "Phase 2c". swarm-cursors(라이선스 없음)는 코드·컨셉 모두 미사용.
> **v3 "사람이 만든 것처럼" (2026-11-10).** 영문 소제목 · tinted 교대 · 유리 카드 그리드 · 일괄 fade-up 을 걷어내고 섹션마다 배치(stack/split)와 등장(rise/fade/기본)을 달리했다. 카피는 1인칭 대화체(사실 · 수치 불변). 인터랙션: 강의 필터 ↔ 산업군 막대, 스파크라인 스크럽, 전문 분야 토글, 경력 더 보기, 커서 스포트라이트 · 자석 버튼, 이메일 복사 토스트, ⌘K 팔레트, 라우트 View Transitions. 표 · 결정은 README "v3" 절, 결과는 handoff "Phase 2d".
> **멘토링 스크롤 캐러셀 (2026-12-23).** 겹쳐 쌓던 카드 스택 대신, expanded 에서 섹션을 400svh 로 늘리고 sticky 스테이지 안 가로 트랙이 스크롤 구간마다 한 장씩 미끄러진다(`fx/carousel` · `.landing-carousel-*`). 스크롤은 가로채지 않는다. 아래 페이지 버튼은 그 장 구간으로 부드럽게 이동. compact · medium · reduced-motion 은 번호 목록.
> **3D 히어로 제거 (2026-12-11).** 히어로 우측 three.js 캔버스(백자 · 흑유 장면)는 애니메이션 오류로 통째로 걷어냈다. `three` · `@react-three/*` 의존성도 없다. 히어로 배경은 영상 · 광선 · 오브뿐이다.
UI 는 `@sandbox/ui` 만 소비한다(여기서 공용 컴포넌트를 새로 만들지 않는다 — 필요하면 `/new-component` 로 `packages/ui` 에).

## 절대 규칙
1. 색/간격/타이포/radius/shadow 하드코딩 금지. 토큰 유틸리티만.
2. 무거운 클라이언트 전용 라이브러리(에디터 등)는 `next/dynamic(..., { ssr: false })` 로만 로드한다. 서버 컴포넌트에서 import 금지. (3D 를 다시 들인다면 이 규칙을 따른다)
3. 스크롤 상태의 SSOT 는 브라우저(네이티브 스크롤). 앵커 이동만 CSS `scroll-behavior: smooth`(멘토링 캐러셀 페이지 버튼의 `scrollTo({ behavior: 'smooth' })` 도 클릭 한 번의 앵커 이동으로 본다). **섹션 scroll-snap 금지**(2026-11-08) — `y proximity` + 모든 섹션 `snap-align: start` 가 휠 1틱을 120~470px 로 늘리고 지나친 시작점으로 **위로** 끌어올렸다(실측 2039→1940→2040). Lenis 등 스크립트 스크롤도 금지. 값은 `src/landing/scroll/store.ts` ref 하나. 섹션 본문은 지연 마운트하지 않는다 — 서버 HTML 에 실려야 JS 를 돌리지 않는 크롤러 · AI 답변 엔진이 읽는다(2026-12-03, LazySection 폐기).
4. 히어로 배경 영상(12초 루프) 외의 페이지 배경 애니메이션은 금지(DOM 오브는 정적 또는 40s 이상 느린 드리프트만, 히어로 사선 광선 `.landing-shard` 도 정적). 유일한 예외는 타이핑 캐럿 `.landing-caret` 의 0.8s 깜빡임(텍스트 커서 관례)과 liquid glass glow 의 흐름(활성 표면 안에서만 — `@sandbox/ui` GlassSurface, design.md §6.13). **포인터가 움직일 때만 반응하는 효과**(커서 스포트라이트 `.landing-spot`, 자석 버튼 `.landing-magnet`, 스파크라인 스크럽)는 배경 애니메이션이 아니다 — 단 `(hover: hover) and (pointer: fine)` 에서만 켜고 DOM 에 직접 쓴다(리렌더 금지). `prefers-reduced-motion` 은 시간 정지 + 리빌 투명도만(캐럿 고정 · 스파크라인 즉시 · 캐러셀 전환 없이 즉시(그 전에 목록으로 대체) · 스포트라이트 · 자석 · 라우트 전환 끔).
5. 랜딩 내용은 `src/landing/content/landing.ts` 한 파일. **역할 표기**: 멘토링 외에는 메인 강사 단독이 아니다 → "가르칩니다 · 강의했습니다 · 담당 · 출강" 금지, "기술 강사로 참여 · 실습 지도 · 교육 참여"(테스트가 금지 표현을 잡는다). **역량 표기**(2026-12-23): 그 경험으로 커리큘럼 설계 · 메인 강의를 "맡을 수 있다" 는 앞으로의 역량은 알린다(히어로 셋째 줄 · 교육 이력 `leadNote` · 전문 분야 칩 · 문의 · 헤더 태그라인 · SEO 설명). 과거에 메인으로 진행했다고 읽히게 쓰지 않고, 근거는 기존 값(참여 과정 수 · NCS 확인강사)만. 말투는 1인칭 대화체(v3) — 다듬을 때도 사실 · 수치 · 기간 · 고객사 표기는 건드리지 않는다. 파생 표시(최근 강의, 필터 결과 수, 스크럽 읽기)는 기존 값을 고르기만 하고 새 수치(누적 합 등)를 화면에 내지 않는다. 기준은 **2026-10 공개용 이력서**(38곳 · 1,000h+ · 1,200명+ · 51과정 · 3년 차). 이력서에 없는 수치·채움 섹션 금지. 전화번호·생년월일 금지. 기업 고객사는 업종·대상·일반화된 주제로만 표기.
6. (폐지 — 3D 캔버스 frameloop 규칙. 2026-12-11 3D 제거)
7. **반응형은 토큰 브레이크포인트 3개만** (`medium` 600 · `expanded` 1024 · `wide` 1440). 칩·숫자처럼 nowrap 인 요소는 카드 폭이 줄어드는 600~1023 구간에서 넘치기 쉽다 — 줄바꿈 허용(`whitespace-normal h-auto`) 또는 열 수를 줄인다. 작업 후 `tools/capture-landing.mjs` 로 390·640·768·1024·1280 에서 `scrollWidth === clientWidth` 를 확인한다.
8. 다크 모드는 토큰(`html[data-theme]` · 시스템)으로만 처리한다. 토글은 `@sandbox/ui` `ThemeToggle`(localStorage `bs-theme`, 기본 system). next-themes 금지.
9. 섹션 등장은 `Section` 이 **윗변 기준**(threshold 0, 아래 15% 선)으로 켠다. 보이는 비율 기준을 쓰지 않는다 — 뷰포트보다 훨씬 긴 섹션(멘토링 400svh)은 제목이 늦게 떠 빈 화면이 생긴다. 새 섹션은 영문 대문자 소제목 · 유리 카드 그리드 반복을 쓰지 않는다(v3).
10. **텍스트 선택은 기본 차단**(`body { user-select: none }`, 2026-11-16). 블로그 본문을 감싸는 요소에만 `data-selectable`(또는 `select-text`)을 붙여 연다. 입력 칸 · contenteditable 은 항상 선택 가능.

## 구조
```
app/                 라우트(서버 컴포넌트). layout.tsx 가 AmbientBackground + AppShell
app/globals.css      @import "@sandbox/ui/styles.css" + 리빌(기본/fade/rise)·영상·막대·캐럿·광선·스파크라인·캐러셀·스포트라이트·자석·라우트 전환 CSS
src/landing/         랜딩 전용 (content · scroll · observe · fx · sections) — 트리는 docs/structure.md
                     fx/ = words · bars · shards · sparkline · carousel · course-filter · magnet · hero-fade · latest · dissolve · intro · meta (순수 함수 + 테스트, WebGL/DOM 없이 Vitest 로 고정)
                     filter/store.ts = 산업군 막대 ↔ 강의 이력이 공유하는 필터 상태
src/blog/            블로그(목록 · 글 · 렌더). 글 원본은 content/posts/*.md, 이미지 public/blog/img/ — tools/migrate-velog.mjs 가 만든다
src/blog/editor/     노션식 에디터(Tiptap 3). **꺼 둔 상태가 기본** — /write 는 canWrite() 가 false 면 404.
                     켜는 조건: BLOG_EDITOR_ENABLED=true + 세션 user id === OWNER_USER_ID(세션은 src/auth/ — 로그인 env 가 없으면 null).
                     로컬에서 보기: BLOG_EDITOR_DEV_BYPASS=1 (NODE_ENV=production 이면 무시). 에디터 번들은 /write 에서만 dynamic import(ssr:false).
                     초안은 지금 IndexedDB(EditorStore 인터페이스) — Supabase 를 붙이면 구현체만 바꾼다.
src/errors/          오류 화면(404 · 500) 문구와 배치. app/not-found · app/error · app/global-error 가 쓴다.
                     404 문구는 하나 — 숨긴 화면(/write 등)에 다른 문장을 쓰면 존재가 드러난다. 그림은 public/status/(Fluent Emoji 3D, MIT — LICENSE.txt 함께 배포).
src/seo/             검색 · GEO. 사이트 메타 SSOT 는 seo/site.ts(도메인 · 이름 · 저자 — 사실은 랜딩 content 에서만).
                     새 페이지는 pageMetadata({ title, description, path }) 로 canonical · OG · 트위터를 한 번에 — Next 는 하위 openGraph 가
                     상위 것을 통째로 대체한다. 구조화 데이터는 <JsonLd data={graph(...)}/>. 검색 엔진 소유 확인은 env
                     (GOOGLE_SITE_VERIFICATION · NAVER_SITE_VERIFICATION · BING_SITE_VERIFICATION, 빌드 때 읽음).
src/blog/comments/   익명 댓글. 브라우저 → /api/posts/[slug]/comments · /api/comments/[id] → Supabase RPC.
                     env(SUPABASE_URL · SUPABASE_SECRET_KEY · COMMENT_IP_SALT)가 없으면 API 503 + UI 「댓글은 곧 열려요」.
                     규칙(레이트리밋 · 잠금 · 답글 깊이)은 SQL 에만 있다 — 여기서 다시 구현하지 않는다. 켜는 절차는 supabase/README.md
src/auth/            소유자 로그인(Supabase Auth + Google, 2026-12-23). config(env 게이트) · owner(판정, 순수) · safe-next(오픈 리다이렉트 방지) · session(server-only).
                     라우트: /login · /api/auth/{login,callback,logout}. env(SUPABASE_URL · SUPABASE_PUBLISHABLE_KEY)가 없으면 전부 404.
                     소유자 = 세션 user id === OWNER_USER_ID. 개발 서버에서만 OWNER_DEV_BYPASS=1. 세션 쿠키는 httpOnly — 브라우저 JS 가 Supabase 를 직접 부르지 않는다.
                     proxy.ts(Next 16 의 middleware)는 토큰 갱신만 하고 matcher 는 /games · /write · /login 뿐이다 — 넓히면 랜딩 · 블로그가 요청마다 함수를 지난다.
src/games/           /games 목록(소유자 전용, 아니면 404) + /games/<id>/… → games zone rewrite(GAMES_ZONE_URL 없으면 404).
                     links(공유 주소 계산, 서버 전용 — GAMES_ID_SECRET) · rewrites(순수) · game-list(클라이언트: 복사). 게임 코드는 여기 없다(apps/game-*).
src/shell/           세 라우트 공통 — palette-items(⌘K 항목) · clipboard. 조립은 app/command-palette.tsx
tests/setup.ts       jsdom 폴리필
```

## 명령
```bash
npx nx dev web            # :3000 (turbopack)
npx nx test web
npx nx affected -t lint test typecheck build
```
