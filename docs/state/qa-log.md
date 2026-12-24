# QA · 버그 · 컨벤션 이슈 원장

> 유지보수·에러 핸들링 히스토리. **모든 PR/커밋 묶음은 여기에 한 절을 남긴다.**
> 기록 대상: qa-verifier 지적 사항, 개발 중 스스로 발견한 버그, 컨벤션 위반(토큰 하드코딩·경계·커밋 규칙), 재현 안 되는 간헐 이슈, 의도적으로 미룬 결함.
> 형식: `[상태] 증상 → 원인 → 조치(커밋)`. 상태는 `fixed` / `open` / `deferred` / `wontfix` / `flaky`.

## 2026-12-24 — 오류 화면: 404 · 500 (feat/error-pages)
범위: `app/not-found.tsx` · `app/error.tsx` · `app/global-error.tsx` · `src/errors/` · `public/status/` · `app/write` 메타.

### 사용자 요청
- Next 기본 404(영문)만 나온다 → 친근한 구어체로. 500 은 「페이지에 오류가 있어 해결 중이에요」 + 메일 문의. 둥글둥글한 오픈소스 3D 그림으로 상태를 바로 알 수 있게.

### 결정
- 404 문구는 하나. 존재를 숨기는 화면(/write · /games · /login)에 「잘못된 접근」을 따로 띄우면 그 주소가 있다는 뜻이 된다.
- STATES.md 의 큰 「404」 숫자 대신 문장을 제목으로, 코드는 작은 글씨로(사용자 결정).
- 그림은 Microsoft Fluent Emoji 3D(MIT) — 나침반 · 공사 바리케이드. 고지는 `public/status/LICENSE.txt`.
- 문의 주소는 랜딩에 공개된 `LANDING.contact.email`. 메일 앱이 없는 사람을 위해 주소 글자를 선택할 수 있게 뒀다.

### 개발 중 발견
- [fixed] 랜딩 · 블로그 HTML 에 나침반 preload 가 들어감 → Next 가 루트 not-found 를 모든 페이지에 싣고 React 가 그 안의 img 를 preload → `loading="lazy"` + 테스트.
- [fixed] 오류가 콘솔에 두 번 찍힘 → Next 가 이미 기록한다. 직접 넣은 console.error 제거.
- [n/a] 내장 브라우저에서 「다시 시도」가 멈춘 듯 보임 → Chrome(Playwright)에서는 모션 켬 · 끔 모두 복구됨. 가려진 창에서 View Transition 이 진행되지 않은 것으로 추정.
- [fixed · qa MEDIUM] `/write` 가 404 인데 탭 제목은 「글쓰기 · Buddle」 → 정적 `metadata` 는 `canWrite()` 와 무관하게 나간다(12-03부터) → `generateMetadata` 안에서도 `notFound()`. 테스트 `write-page.test.ts`, 브라우저에서 제목 · robots 가 없는 주소와 같음을 확인.
- [deferred] 같은 구조가 `/games`(「게임」) · `/login`(「로그인」)에도 있다(PR #17 로 master 에 들어옴) — `fix/games-404` 에서 같은 방식으로.
- [open · qa LOW] `/write` 404 는 서버 HTML 의 body 가 비어 JS 가 있어야 그려진다(요청마다 그리는 라우트). curl 로는 없는 주소와 구별된다.
- [open · 참고] `robots.ts` 의 `Disallow: /write` 와 공개 저장소가 이미 경로를 드러낸다 — 화면 문구 통일은 일반 방문자 기준의 숨김이다.
- [deferred] 게임 zone 의 `404.html` 문구 — `fix/games-404` 에서 이어서.
- [fixed] PR #17 머지 뒤 master 와 충돌 — 이 파일 1곳. 양쪽 절을 모두 남겼다.
- [fixed] 병합 커밋의 pre-commit 에서 `editor-app.test.tsx` 자동 저장 테스트가 2회 연속 실패(「저장됨」 기대, 「저장 중…」) → 저장소에 값이 들어간 것만 기다리고 상태 문구는 바로 단언해서, 부하가 있으면 화면 갱신보다 앞선다. 단독은 5/5 통과 → 상태 문구도 `waitFor` 로 기다린다. 12-23 절들의 [flaky] 자동 저장 테스트와 같은 원인으로 보인다.

## 2026-12-24 — games zone 운영 반영 전 점검 (브랜치 feat/games-zone)
범위: `apps/games` `build.mjs` · `src/build-plan.ts`(blankPages) · `vercel.json`(trailingSlash 제거) · `apps/web` `app/robots.ts` · `app/api/auth/{login,callback}` · README · architecture §1.7 · handoff.

### 한 일
- `origin/master`(PR #15 까지)에 rebase — 충돌 `docs/state/qa-log.md` 1곳(양쪽 절 보존). `feat/remove-hero-3d` 는 PR #10 으로 이미 머지.
- 운영 실측: `/api/health` → `db: disabled`, `/games` · `/login` · `/games/space-kart` 404(env 없음 — 의도한 닫힘).
- 사전 조사 워크플로우 4갈래(로그인 왕복 · Vercel rewrite/헤더 · 공개 저장소 누출 · Supabase 준비) + 갈래별 반박 검증. 코드와 문서 대조이고 실제 배포 · 로그인은 아직 없다.

### 조사에서 나온 것
- [fixed · important] zone 의 `/` 와 `/games/` 에 index 가 없다 → Vercel 프로젝트의 Directory Listing 이 켜져 있으면 `/games/` 가 id 폴더 이름을 보여 준다(custom 404 는 목록을 막지 못한다 — Vercel 문서). zone 호스트는 공개 저장소의 배포 기록에 남아 비밀이 아니다 → `blankPages()` 로 두 곳에 빈 문서. 대신 zone 루트는 404 가 아니라 빈 문서 200 이다.
- [fixed · important] zone `trailingSlash: true`(붙이는 308) × web(Next, 떼는 308) → 확장자 없는 하위 경로가 404 대신 리다이렉트 루프가 될 수 있다(반박 검증: plausible — 배포가 없어 재현 못 함) → zone 에서 설정 제거. 게임은 절대 base 라 끝 슬래시가 필요 없다.
- [fixed · important] `robots.txt` 의 `Disallow: /games` 가 `/games/<id>` 까지 막아 크롤러가 noindex 헤더를 못 읽는다 → `/games$`.
- [fixed · important] README 가 `SUPABASE_URL` 이 이미 있다고 전제했다. 운영에는 없다 → env 표에 추가, `/login` 404 일 때 볼 곳 안내.
- [fixed · important] 첫 로그인(소유자 미등록) 직후 README 가 말한 안내문이 아니라 `/games` 404 에 도착한다 → README 5번을 실제 동작으로 고침.
- [fixed · minor] callback 이 실패 이유를 버려 처음 켤 때 원인을 가를 수 없다 → 이유 한 단어만 `console.error`(code · 토큰 · 설명문은 남기지 않는다, 식별자 모양만 통과).
- [fixed · minor] 「다른 계정으로 다시 로그인」 안내와 달리 Google 이 같은 계정으로 바로 돌려보낼 수 있다 → `prompt=select_account`.
- [open · important] 로그인만 켜면 휴면 방지 Cron 이 Supabase 를 부르지 않는다(health 가 댓글 env 에 묶임) → README 에 적고 미룸(architecture §1.7).
- [deferred · minor] 미리보기 주소에서는 로그인이 끝나지 않는다(redirectTo = 요청 호스트, Redirect URLs 는 운영만) → 로그인 env 를 Production 에만 넣도록 안내.
- [deferred · minor] `?next=` 가 붙은 callback 주소가 Supabase 의 정확 일치 항목에 통과하는지 미확인 → 첫 왕복에서 주소창 확인, 안 되면 `…/callback**`.
- [deferred · minor] PKCE `flowId` 미전달(verifier 슬롯 쿠키가 남는다) · `setAll` 이 ssr 의 캐시 금지 헤더를 버린다 · 외부 rewrite 캐시로 rev 폐기 뒤 해시 에셋이 CDN 에 남을 수 있다 · 번들의 three(MIT) · postprocessing(Zlib) 고지가 배포물에 남는지 미확인.
- 누출 스캔: 추가된 텍스트 82개 · 바이너리 35개에서 비밀값 · 키 · project ref · user id · 운영 게임 id 0건. 게임 소스의 통신은 자기 에셋 fetch 뿐, localStorage 키는 전부 `sk-`.

### qa-verifier 판정
- **PASS**(HIGH 0 · MEDIUM 1 · LOW 7). zone 실빌드 + 미리보기로 `/` · `/games/` 200(본문에 id 0건), 틀린 id · slug 404, 리다이렉트 없음 확인. `Disallow: /games$` 가 Next 직렬화에서 그대로 나감 확인.
  - [fixed · MEDIUM] callback 로그 테스트가 「식별자 모양만 통과」를 고정하지 않았다(가드를 지워도 통과) → 개행 · 공백 · 65자 · `error_description` · `no_code` · `error` 만 있는 경우를 단언.
  - [fixed · LOW] 테스트 상태 초기화에 `oauthOptions` 누락, spy 를 `finally` 없이 복원, login 라우트 줄바꿈, `apps/games/CLAUDE.md` 규칙 5 에 빈 문서 200 예외 미기재.
  - [deferred · LOW] robots 단언이 rewrite 테스트 파일에 있다 · `build.mjs` 가 `blankPages()` 를 실제로 쓰는지는 실빌드로만 확인 · `/games$` 는 `$` 를 모르는 크롤러에는 목록 차단이 사라진다(목록은 비소유자에게 404 + noindex 라 실해 없음).

### 환경
- [open · LOW] pre-push 훅(`nx affected -t build`)이 `games:build` 를 돌리는데 `GAMES_ID_SECRET` 이 없으면 실패한다(의도한 실패 — 규칙 3). `apps/games/.env.local` 이 없는 새 워크트리에서는 푸시가 막힌다 → 이번에는 일회용 값을 env 로 주고 푸시했다. 훅에서 일회용 값을 넣을지, 워크트리마다 `.env.local` 을 둘지는 미정.
- Vercel 커넥터가 연결된 계정에는 프로젝트가 0개다 — `buddle.it.kr` 을 호스팅하는 계정과 다르다. web 프로젝트 설정 · env 는 읽지 못했고 운영 응답(curl)으로만 추정했다.
- 로컬 `fix/games-404`(다른 세션)는 rebase 전 커밋 위에 있다. 건드리지 않았다. `build.mjs` 의 404 쓰기 줄이 겹친다.

### 테스트
- 실패 테스트 먼저 5개(games 2 · web 3) → 구현 후 `nx run-many -t lint test typecheck` 통과(web 290 · games 10 — 판정 뒤 보강 포함), `nx build web` 통과.
- zone 을 임시 비밀값으로 빌드: `dist/{404.html,index.html,games/index.html,games/<id>/}`.

### 아직 못 한 것 (계정 작업 뒤)
- [open] 실제 Google 로그인 왕복 · 세션 쿠키 · proxy 토큰 갱신, Vercel 의 rewrite · 헤더(중복 CSP 병합 포함) · 끝 슬래시 동작.

## 2026-12-23 — games zone · 소유자 로그인 (브랜치 feat/games-zone)
범위: `packages/game-catalog`(신규) · `apps/game-space-kart`(신규, ~/Documents/space-kart 이전) · `apps/games`(신규, zone 조립) · `apps/web` `src/auth/*` · `proxy.ts` · `app/login` · `app/api/auth/*` · `app/games` · `src/games/*` · `src/security/headers.ts` gameHeaders · `next.config.ts` rewrites · `eslint.config.mjs` scope:games · 루트 `package.json` overrides. 결정은 `docs/architecture.md` §1.7.

### 사용자 요청
- 강의용 AI 제작 게임을 같은 도메인의 별도 SPA(zone)로. `/games` 는 내 Google 계정만, 게임은 유추 못 할 id 주소로 공유, 첫 게임은 카트 게임. 기획이 맞는지도 검증.
- 기획 검증 결과(사용자 승인): zone 분리는 맞지만 이유는 트래픽이 아니라 번들 · 배포 격리 / 목록은 서버가 있는 메인 zone 에 / 저장소가 공개라 id 는 순번 암호화가 아닌 env 비밀값 HMAC / 비공개 링크의 한계는 noindex · no-referrer · rev 폐기로 보완.

### 개발 중 발견
- [fixed] `npm install` ERESOLVE — postprocessing 6.39.6 의 peer 가 `three < 0.188` 인데 원본 게임은 0.188 로 검증됐다(pnpm 은 peer 를 막지 않는다) → 루트 `overrides` 로 원본 조합 유지. three 를 내리지 않았다.
- [fixed] web typecheck TS5097 — `@sandbox/game-catalog` 가 Node 타입 스트리핑용으로 `.ts` 확장자 import 를 쓴다 → `apps/web/tsconfig.json` 에 `allowImportingTsExtensions`.
- [fixed] 게임 경로 보안 헤더가 안 붙었다 → Next 서버는 **외부 rewrite 응답에 next.config headers() 를 붙이지 않는다**(dev · start 모두 실측). zone 의 `vercel.json` 을 SSOT 로 하고 로컬 미리보기도 같은 값을 보내게 했다. web 의 `gameHeaders` 는 사본, 두 값의 일치는 `headers.test.ts` 가 고정.
- [fixed] 게임 소스의 절대 경로 3곳(`/audio/…` · `/models/…` · `/src/main.ts`)은 zone 의 `/games/<id>/` 아래에서 404 → `import.meta.env.BASE_URL` · 상대 경로. 원본 대비 바뀐 줄은 이 3줄뿐.
- [flaky · 환경] 브라우저 pane 이 숨겨진 상태라 rAF 가 초당 2프레임으로 조절됐다 — 레이스가 멈춘 것처럼 보였지만 20초 뒤 경과 0:15 · 185km/h · 포털 통과를 확인. 프레임률 · 체감 성능은 이번에 재지 못했다.
- [wontfix] 작업 트리에 세션 밖 변경(nx 22.7.10 범프 · nx.json analytics · storybook 핀)이 있었다. 게임 의존성 설치가 같은 lock 을 고쳐 갈라낼 수 없다 → 커밋에 함께 들어간다.

### qa-verifier 판정
- 1차 **FAIL**(HIGH 1 · MEDIUM 2 · LOW 10):
  - [fixed · HIGH] `safeNext` 오픈 리다이렉트 — `//` 검사를 원문에만 하고 반환은 정규화된 pathname 이라 `/.//evil.example` · `/%2e//evil.example` · `/x/..//evil.example` 이 `//evil.example` 로 나왔다. `/login?next=…` 로 로그인한 소유자를 외부로 보낼 수 있었다 → 정규화된 경로에 `//` 가 있으면 거절, 재현 입력 8개 + 멱등 · 같은 출처 테스트 추가.
  - [fixed · MEDIUM] 인증 조립 지점에 테스트가 없었다 → `src/auth/wiring.test.ts` 16개(getUser 사용 · env 개명 · /games 404 분기 · /login · callback · login · logout 의 리다이렉트 목적지).
  - [fixed · MEDIUM] QA 로그 · 상태 원장 미갱신 → 이 절과 handoff.
  - [fixed · LOW] `packages/game-catalog/project.json` 의 `$schema` 가 일괄 치환으로 깨져 있었다. 의미 없는 테스트 2개(HMAC 출력에 'space' 없음 · 중복 단언) → 독립 계산(openssl)한 알려진 벡터 테스트로 교체.
  - [fixed · LOW] `gameHeaders` 주석이 실측과 반대였다. id 입력 표기("slug + rev" → `"<slug>\n<rev>"`) 문서 3곳.
  - [fixed · LOW] 공유 주소 끝 슬래시 때문에 매번 308 → 슬래시 없는 `/games/<id>` 로. `requestOrigin` 이 `X-Forwarded-Host` 를 믿었다 → localhost 일 때만 host 를 쓰고 그 외엔 `SITE.url`.
  - [fixed · LOW] 게임 CSP 폭 — 워커 없는 게임에 `worker-src blob:` · `connect-src data:` 가 열려 있었다 → 제거 후 브라우저에서 로딩 · 메뉴 표시 · 콘솔 CSP 위반 0 확인.
  - [fixed · LOW] zone 빌드는 Node 22.18+ 가 필요한데 안내가 없었다 → `apps/games/package.json` engines 24.x + README.
  - [fixed · LOW] `safeNext('/login/')` · `/LOGIN` 통과 → 소문자 · 끝 슬래시 정리 후 비교.
  - [open · 설계] 게임 JS 가 메인 사이트와 같은 출처에서 돈다(localStorage 공유, 소유자 브라우저에서 `/games` fetch 가능). "같은 도메인" 요구와 맞바꾼 것 → 올리기 전 코드 검토를 규칙으로(`apps/games/CLAUDE.md` 7).
- 재검증 **PASS**(HIGH 0 · MEDIUM 0 · LOW 6). `safeNext` 는 1차 입력 7개 + 고정 입력 약 130개 + 조합 퍼즈 60만 건에서 위반 0. 커밋 대상 118개 파일에 로컬 id · 비밀값 0건.
  - [fixed · LOW] CSP 일치 테스트가 web 쪽에만 있어 `vercel.json` 만 고치면 affected 에 안 잡혔다 → games 쪽 테스트에 좁힌 지시어 고정 + web test 타깃 inputs 에 `vercel.json`.
  - [fixed · LOW] logout 테스트가 `signOut` 호출을 세지 않았다 → 카운터 단언. 루트 CLAUDE.md 에 zone 빌드의 Node 22.18+ 표기.
  - [deferred · LOW] `proxy.ts` · `/login` 비소유자 분기 · `/games` 목록 내용에 테스트 없음. 실제 세션 쿠키가 있어야 의미가 있어 Google 로그인 연결 때 같이.
  - [deferred · LOW] `safeNext` 가 `/%6cogin` 처럼 인코딩된 `/login` · `/api` 를 통과시킨다 — Next 가 디코딩해 매칭하지 않아 404 로 끝나고 출처는 같다(무해).
  - [wontfix · LOW] zone CSP 에 `upgrade-insecure-requests` 없음 — 로컬 미리보기(http)와 같은 값을 쓰려는 의도, HSTS 가 대신한다.

### 미검증 (운영 키가 있어야 한다)
- [open] 실제 Google 로그인 왕복 · callback 의 세션 쿠키 설정 · proxy 의 토큰 갱신. 더미 Supabase 주소로는 시작 리다이렉트(PKCE · HttpOnly 쿠키)와 실패 경로까지만 봤다.
- [open] Vercel 동작: 외부 rewrite 응답에 web 헤더가 붙는지, zone 의 `trailingSlash` · 404 응답 헤더, rev 폐기 뒤 엣지 캐시.

### 테스트
- `nx run-many -t lint test typecheck` 7개 프로젝트 통과(web 282 · game-catalog 11 · games 8 · game-space-kart 레이스 9판 PASS). `nx build web`: `/` · `/blog` · `/calendar` 정적 유지, `/games` · `/login` · `/api/auth/*` 동적.
- 로컬 통합(web :3000 → zone :5190): `/games/<id>` 200 · 게임 로딩 · 레이스 진행 · 모델 32 + 소리 3 요청이 전부 `/games/<id>/` 아래 / `/games/space-kart` · 틀린 id · zone 루트 404 / `/games` 는 우회 없으면 404.
- 경계: game-space-kart 에서 `../../web/…` import → `@nx/enforce-module-boundaries` 오류 확인 후 원복.

## 2026-12-23 — 교육 일정: 출강 불가 날 비활성 + 툴팁 (PR feat/calendar-unavailable)
범위: `src/calendar/schedule.ts`(UNAVAILABLE_DATES · 문구 · 달 범위 2027-03까지) · `calendar-view.tsx`(그리드 · 목록 · 월 요약) · 테스트 2개.

### 사용자 요청
- 외부 일정으로 교육 참여가 어려운 날을 비활성으로 표시해 담당자가 알 수 있게. 사유는 적지 않고, 커서를 올리면 「해당 일에는 외부 일정으로 인해 출강이 불가합니다」.

### 구현
- 데이터: 날짜 배열만(사유 필드 없음). 개인 캘린더에서 사용자가 고른 8일 — 교육 날과 겹치지 않음을 테스트로 고정.
- 그리드: 빈 날(`disabled`, 포커스 불가)과 구분 — `aria-disabled` + 회색 바탕 · 날짜 취소선 · 「출강 불가」 작은 라벨. 클릭해도 선택되지 않음.
  툴팁은 `@sandbox/ui` Tooltip(hover · 키보드 포커스로 열림). 접근성 이름에 같은 문장.
- 터치(hover 없음)에서는 Tooltip 이 숨으므로 날짜별 목록에도 같은 문장을 보여 준다.
- 월 요약에 「출강 불가 N일」. 달 이동 범위를 출강 불가 날이 있는 2027-03까지 넓힘(2 · 3월은 교육 0회).
- 문구 예외: 규칙 5 의 「출강」 금지는 과정 표기 대상 — 이 문장은 사용자가 직접 정해 그대로 씀(schedule.ts 주석).

### 개발 중 발견
- [fixed] 목록이 `BY_DATE[iso]` 를 바로 읽어 출강 불가 날(교육 없음)에서 undefined.map 으로 깨짐 → 출강 불가 날은 문구만 렌더.
- [fixed · 컨벤션] 저장소에 prettier 설정이 없는데 npx prettier 를 돌려 파일 전체가 재포맷됨 → 원본에서 변경만 다시 적용.
- [fixed · qa MEDIUM] 주석 · 이 절 · 테스트가 사유(일정 종류)를 적고 있었음(공개 저장소) → 지우고, 테스트는 칸 · 목록 텍스트를 정확히 비교하는 방식으로.
- [fixed · qa LOW] 좁은 화면 칸(약 45px)에서 「출강 불가」 라벨이 줄바꿈 → medium 이상에서만 표시(좁은 화면은 취소선 · 회색 바탕 + 목록 문장).
- [flaky] `editor-app.test.tsx` 자동 저장 디바운스 테스트가 qa 첫 실행에서 1회 실패, 재실행 통과 — 기존에 기록된 타이밍 이슈, 이번 변경과 무관.
- [n/a · LOW] 2027-04 이후 첫 화면 달이 교육 없는 3월이 된다 — 다음 일정 반영 때 자연히 해소.
- [n/a] 헤드리스 스크린샷에서 툴팁이 흐리게 보임 → 등장 애니메이션 도중 캡처. 계산된 스타일(bg #14171d · opacity 1) 확인 후 재촬영으로 정상.

## 2026-12-23 — 교육 일정 뭉그러뜨리기: 시간 제거 · 교육명 일반화 (PR feat/calendar-blur)
범위: `src/calendar/schedule.ts`(데이터 · 공개 기준 주석 · 안내문) · `month.ts`(시간 타입 · 정렬 제거) · `calendar-view.tsx`(시간 줄 · 도구 라벨 제거) · 테스트 3개.

### 사용자 요청
- 앞으로 올릴 때 시간대를 모두 빼고, 교육명도 최대한 뭉그러뜨려 어느 기업의 무슨 교육인지 추정할 수 없게. 지금 데이터에도 바로 반영.

### 바꾼 기준 (schedule.ts 문서 주석이 SSOT, 테스트가 허용 목록으로 고정)
- 날짜만 — 과정 · 회차 시간 필드 자체를 없앴다(타입에서 제거, 화면의 시간 줄 삭제).
- 교육명 3개(AI 활용 교육 · AI 개발 실습 교육 · AI 데이터 실습 교육), 내용 3문장 중에서만. 도구(tool) 필드 삭제.
- 업종은 넓은 분류(제조 · 금융 · 건설 · 서비스 · 공공)로만, 대상은 일반 직급으로만 — 회사 고유 직급명 금지. (원본 → 공개 표기 대응은 공개 저장소에 적지 않는다)
- id 를 course-N 으로 — 이전 id 가 과정 주제를 드러냈다(번들에 실림).
- 학교 실명(평택대학교)은 기존 규칙대로 유지, 과정명 · 내용만 일반화.
- 날짜 · 회차 수(41)는 그대로.

### 남은 판단
- [open] 날짜 패턴(같은 과정의 반복 요일 · 기간)과 업종 · 대상 조합은 여전히 약한 단서다 — 더 줄이려면 같은 날 과정 묶음만 남기거나 업종을 빼는 방법이 있다(사용자 확인 대상).
- [open] 랜딩의 「주요 교육 참여 이력」 · 산업군 막대(이력서 기반 과정명 · 업종 · 기간)와 맞대 보면 캘린더 과정을 짐작할 수 있다 — 랜딩까지 뭉그러뜨릴지 사용자 확인 대상.
- [open] 이전 공개 표기(과정명 · 시간 · id)는 원격 git 이력에 남아 있다 — 지우려면 이력 재작성 + force push 가 필요해 사용자 결정 대상.
- [fixed · qa MEDIUM] 이 절 초안이 원본 업종 · 직급 → 공개 표기 대응을 적었다 → 규칙만 남기고, 이전 캘린더 절들의 원본 단서(과정명 · 시간 · 기관 성격)도 같은 기준으로 지웠다.
- [fixed · qa LOW] handoff 스펙(blog-calendar)에 「공개 화면은 시간을 싣지 않는다」 메모.

## 2026-12-23 — 교육 일정 2027년 1월 반영 (PR feat/calendar-2027-01)
범위: `src/calendar/schedule.ts`(기존 과정 4회 추가 · 과정 1개 신규 · SCHEDULE_MONTHS 에 2027-01) · schedule.test · calendar-view.test.

### 사용자 요청
- 2027년 1월 일정도 기존과 같은 기준으로 마스킹해 반영.

### 데이터 (Google 캘린더 「lecture schedule」 2027-01, 7건 → 7회차 2과정)
- 기존 과정과 같은 원본 과정 4회 → 그 과정에 이어 붙였다.
- 새 과정 3회 → 업종 · 대상 · 일반화한 교육명으로.
- 장소 · 메모(출근 · 시급 · 동기화 메모)는 싣지 않았다. 11 ~ 12월 데이터는 손대지 않았다(다시 옮기지 않음).

### 판단
- [decision] 새 과정의 발주 기관은 「학교 · 지자체 · 공공기관 실명」 범주로 볼지 애매해 기업처럼 업종으로 마스킹했다(보수적). 사용자가 그대로 두기로 확인(2026-12-23).
- 로컬 전용 금지 단어 목록(`leaks.local.json`, gitignore)에 이 기관명을 추가해 테스트가 잡게 했다. 저장소에는 올라가지 않는다.

### 테스트
- 총 41회차(11월 16 · 12월 18 · 1월 7), 달 범위 3개. 1월 7회 고정. 화면: 12월 → 「2027년 1월」 해 넘김 이동, 「7일 · 7회 · 2과정」, 마지막 달에서 다음 버튼 꺼짐. 로컬 금지 단어 검사 통과.
### qa-verifier 판정
- **PASS**(HIGH 0 · MEDIUM 0 · LOW 4)
  - [fixed · LOW] 누출 검사가 id 를 보지 않았다 → id 도 이어 붙여 검사.
  - [fixed · LOW] 해 넘김 범위의 initialMonth · monthMatrix('2027-01') 테스트가 없었다 → 추가.
  - [superseded · LOW] 업종 + 대상 + 달 조합이 후보를 좁힌다 → 「뭉그러뜨리기」 절에서 기준을 강화.
  - [n/a · LOW] tsconfig.tsbuildinfo 는 빌드 산출물이라 커밋에서 뺀다.
- [flaky] run-many(lint · typecheck · test · build 동시) 1회에서 web:test 1건 실패 → 단독 vitest · nx test · 캐시 없이 run-many 재실행 모두 245/245 통과. 동시 실행 부하에서 타이밍 테스트가 흔들린 것으로 보인다(재현 안 됨).

## 2026-12-23 — 커리큘럼 설계 · 메인 강의 역량 표기 (PR feat/lead-instructor-copy)
범위: `content/landing.ts`(히어로 셋째 줄 · 교육 이력 leadNote · 전문 분야 칩 · 문의) · `sections/teaching.tsx`(leadNote 강조 블록) · `shell/site.ts` 태그라인 · `seo/site.ts` 설명 · apps/web/CLAUDE.md 규칙 5.

### 사용자 요청
- 경력이 기술 강사(보조 · 실습)뿐이라 메인 강사 어필이 약하다 → 이 경험으로 커리큘럼 설계 · 메인 강의도 가능하다는 걸 알리고 머지까지.

### 판단
- 규칙 5(지난 과정을 메인 강사로 읽히게 쓰지 않는다)는 사실 보호라 유지. 대신 "맡을 수 있습니다" 형태의 **앞으로의 역량**으로 쓰고, 근거는 기존 값만 — 참여 과정 수 51(숫자 섹션과 같은 상수 `COURSE_COUNT`) · NCS 확인강사(정보기술개발, 자격증 목록에 이미 있음). 새 수치 없음.
- 교육 이력 lead 에 "지난 참여"(roleNote) 바로 아래 "앞으로 맡을 수 있는 역할"(leadNote)을 accent 왼쪽 선으로 나눠 보여 준다.

### qa-verifier 판정
- **PASS**(HIGH 0 · MEDIUM 1 · LOW 3)
  - [fixed · MEDIUM] 헤더 태그라인이 '기술' 을 빼고 커리큘럼 설계를 현재 직함처럼 적었다(전 페이지 노출, roleNote 없음) → '기술 강사 · 멘토 · 커리큘럼 설계 가능'.
  - [fixed · LOW] 히어로 셋째 줄 근거가 멘토링뿐으로 읽혔다 → "여러 과정의 현장에서 쌓은 경험", "눈높이를 맞춰" 복원.
  - [wontfix · LOW] 문의 제목은 현재형 제안이지만 본문이 "맡을 수 있어요" 로 받친다.
  - [checked · LOW] OG 이미지(app/og.png/route.tsx)는 SITE.name · SITE.role("Frontend Developer · AX Instructor")만 그린다 — 바뀐 문구 없음.

### 테스트
- landing.test "역량 표기": leadNote 에 커리큘럼 설계 · 메인 강의 · "수 있습니다/수 있어요" · 51개 과정 · NCS 확인강사, roleNote 유지, 히어로 · 문의에도 문구. 기존 금지 표현 테스트(가르칩니다 · 강의했습니다 · 출강 · 과정을 짭니다 등) 그대로 통과.

## 2026-12-23 — 멘토링 스크롤 캐러셀 (PR feat/mentoring-carousel)
범위: `sections/mentoring.tsx`(MentoringStack → MentoringCarousel) · `fx/carousel.ts`(+테스트, `fx/stack` 삭제) · `globals.css` .landing-carousel-* · apps/web/CLAUDE.md · structure.md.

### 사용자 요청
- 멘토링 카드가 겹쳐 쌓여 나오는 대신, 섹션 전체에 캐러셀을 두고 스크롤할 때마다 한 장씩 슬라이드되며 나오게.

### 구현 메모
- expanded(≥1024) · reduced-motion 아님 → 섹션 400svh(머무는 화면 100 + 장당 60svh) + sticky 스테이지. 진행도를 5 등분해 장 번호를 정하고, 장이 바뀔 때만 상태가 바뀌어 트랙이 `--bs-motion-spring`(560ms) 으로 한 번 미끄러진다. 진행도에 붙여 끌지 않는다 — 중간에 멈춰도 장이 반쯤 걸치지 않는다.
- 스크롤은 가로채지 않는다(규칙 3). 페이지 버튼은 그 장 구간 가운데로 smooth 스크롤(앵커 이동 취급).
- 접근성: region `aria-roledescription=carousel`, 장마다 group `slide` "i / n", 페이지 버튼 `aria-current`. 모든 장 글은 DOM 에 있다(크롤러 · 스크린리더).
- compact · medium · reduced-motion 은 기존 번호 목록 그대로(모바일에서 400svh 고정 구간은 무겁다).

### 개발 중 발견
- [fixed] 다음 장 미리보기가 콘텐츠 폭(1120)에서 칼같이 잘렸다 → 스테이지의 overflow-x-clip 을 섹션으로 올려 화면 끝까지 보이게. clip 은 스크롤 컨테이너를 만들지 않아 sticky 가 유지된다.
- [note] Browser pane 이 숨겨진 상태에서는 rAF 가 돌지 않아 장이 안 넘어가는 것처럼 보였다 — 코드 문제 아님. headless Playwright 로 대신 실측.

### qa-verifier 판정
- **PASS**(HIGH 0 · MEDIUM 1 · LOW 4)
  - [fixed · MEDIUM] landing-v2 handoff README 가 스택을 현재처럼 설명 → 교체 메모 추가.
  - [fixed · LOW] 규칙 3 에 페이지 버튼 smooth scrollTo 를 앵커 이동으로 본다고 명시.
  - [wontfix · LOW] 멀리 떨어진 버튼을 누르면 지나가는 장마다 트랙 전환이 시작된다 — 스크롤을 따라가는 자연스러운 동작. `0${n}` 표기는 10개 미만 전제(목록과 같음).
  - [deferred · LOW] scroll-driver.tsx 주석이 폐지된 scroll-snap 을 언급 — 이번 범위 밖.

### 실측 (Playwright, 1024 다크 · 1280 · 1440)
- 진행도 0 / .1 / .3 / .5 / .7 / .9 / 1 → 장 0 0 1 2 3 4 4. 활성 장 왼쪽 위치 고정, 스테이지가 뷰포트 안. 4번째 버튼 클릭 → 장 3. 가로 스크롤 0. 768 은 목록.

## 2026-12-11 — 3D 히어로(행성) 제거 (PR feat/remove-hero-3d)
범위: `src/landing/three/*` 삭제 · `fx/theme-mix` 삭제 · `sections/hero.tsx` 캔버스 열 제거(히어로는 한 열) · `three` · `@react-three/fiber` · `@react-three/drei` · `@types/three` 의존성 제거 · next.config optimizePackageImports 정리 · apps/web/CLAUDE.md 규칙 2 · 4 · 6 · structure.md 갱신.

### 사용자 요청
- 히어로 3D 행성 애니메이션에서 에러가 난다 → 고치지 말고 3D 를 통째로 빼고 머지까지.

### 개발 중 발견
- [wontfix] 에러 원인은 따로 추적하지 않았다 — 기능을 통째로 지워 재현 대상이 사라졌다. 다시 들인다면 원인부터 재현할 것.
- [fixed] 캔버스 열을 빼면 expanded 2열 그리드 오른쪽이 빈다 → `expanded:grid-cols-*` 제거, 히어로 글은 왼쪽 한 열 + 뒤 영상 배경. 1280 실측: canvas 0개 · 가로 스크롤 0 · 콘솔 에러 0.
- [fixed · qa MEDIUM] 쓰이지 않던 직접 의존성 `maath`(three 헬퍼)가 peer 로 three · @types/three 를 계속 lock 에 끌고 왔다 → `maath` 도 제거, lock 에서 three 0건.
- [fixed · qa LOW] landing-v2 handoff README 에 3D 폐기 메모. 히어로 래퍼의 grid · gap 은 자식 하나라 무의미하지만 세로 가운데 정렬에 쓰여 그대로 둔다.
- CSP `img-src` / `worker-src` 의 `blob:` 은 유지(에디터 이미지 미리보기 등) — 주석만 고쳤다.

### qa-verifier 판정
- **PASS**(HIGH 0 · MEDIUM 1 · LOW 3) — MEDIUM · LOW 처리는 위.

### 테스트
- landing.test: 캔버스 모킹 삭제, expanded · compact 모두 "#top 에 canvas 없음 + 영상 있음" 으로 바꿨다. theme-mix 단위 테스트는 대상과 함께 삭제.
- `nx run-many -t lint typecheck test -p web` 통과(244), `nx build web` 통과.

## 2026-12-10 — 랜딩 숫자 차트 v4 (PR feat/landing-chart)
범위: `src/landing/sections/about.tsx` Sparkline · `fx/sparkline.ts`(axisLabel · tooltipShift) · `globals.css` .landing-spark*.

### 사용자 요청
- 「숫자로 먼저 보면」 차트가 싼티 난다 → 인터랙티브하되 깔끔하게. 얇은 검은 선 → 토큰 그라데이션 영역 차트(산업군 막대와 같은 accent → tertiary) · 과정별 점 · 활성 점(후광 + 바닥까지 점선) · 그 점 위 유리 툴팁 · 양끝 날짜. 값 축 · 누적 합 숫자는 여전히 없다(규칙 5).

### 개발 중 발견
- [fixed] v3 의 "선택 점이 선에서 떨어져 보임" → `pathLength=1` 대시 리빌 + `vector-effect: non-scaling-stroke` 를 함께 쓰면 Chrome 이 대시 길이를 잘못 재 선이 마지막 점 앞에서 끊겼다 → 리빌을 SVG 의 CSS `clip-path` 닦아내기로 바꾸고 pathLength 를 뺐다.
- [fixed] 390 에서 viewBox 5:1 그대로 줄어 차트 높이 ~70px · 점이 점 크기 → SVG 는 `preserveAspectRatio=none` + 고정 높이(h-40 / medium:h-56)로 선 · 영역만, 점 · 활성 점 · 가이드 · 툴팁은 HTML 오버레이(폭과 무관하게 같은 크기). qa 실측: HTML 점 중심과 SVG 경로 점의 차이 0.00px.

### qa-verifier 판정
- 1차 **FAIL**(HIGH 1 · MEDIUM 2 · LOW 3):
  - [fixed · HIGH] 툴팁 3단 정렬(start/center/end)이 점 위치만 봐서, 가운데 점에서 긴 제목 툴팁이 390 · 640 에서 화면 밖으로 잘렸다(390 에서 왼쪽 −73px · 오른쪽 +90px) → `tooltipShift`: left r×100% + translateX(−r×100%) — 툴팁 왼쪽 = r×(차트 폭 − 툴팁 폭) 이라 툴팁이 차트보다 좁으면 항상 안쪽. 실측(9점 × 375/390/640/768/1024/1280): 좌우 안쪽 최소 0px, 가로 스크롤 0.
  - [fixed · MEDIUM] 2과정 툴팁(126px)이 figure 위로 넘쳤다 → 제목 line-clamp-2 + 위 여백 mt-28. 실측 통계 줄과의 최소 간격 30px.
  - [wontfix · MEDIUM] 스크럽이 터치에도 반응(규칙 4 fine-pointer 한정) → 장식 효과가 아니라 입력 컨트롤(role=slider)이라 예외. 터치는 탭으로 고른다. 주석에 명시.
  - [fixed · LOW] 점 투명도 전환이 reduced-motion 에서도 돌았다 → motion-reduce:transition-none. 가이드 점선이 바닥선에 못 미쳤다 → 바닥선까지. 임의값(`max-w-[min(…)]` · `bottom-[2%]` · 인라인 calc) → 스케일 유틸.
- 재검증 **PASS**. 남은 LOW: 320 에서 max-w-xs(320px)가 차트(288px)보다 넓어 4~8px 삐져나왔다 → [fixed] 작은 화면은 max-w-full(차트 폭), medium 부터 max-w-sm — 실측 320 포함 좌우 안쪽 0px. `tooltipShift` 단위 테스트의 경계 루프는 산술 확인일 뿐이고 실제 보장은 브라우저 실측이다. 제목이 두 줄을 넘으면 말줄임(지금은 잘리는 제목 없음, aria-valuetext 는 전체).
- [open] apps/web/CLAUDE.md 규칙 4 가 "스파크라인 스크럽" 을 fine-pointer 한정 효과로 적고 있어 이번 예외(입력 컨트롤 → 터치 탭 허용)와 문서가 어긋난다 — 사용자 확인 후 문구 수정.
- [flaky] 검증 중 `nx run web:test` 1회 실패 · 재실행 3/3 통과 — 에디터 테스트 간헐 실패(PR #7 에서 수정, 이 브랜치엔 아직 없음)로 보인다.

### 후속 — 중간 점 제거 · 매끈한 곡선 (2026-12-10, 같은 PR)
- 사용자 피드백: 선 위 과정별 점이 이질적이다, 선은 최대한 곡선으로(또는 three.js 3D). → 2D 곡선 채택. 3D 는 규칙 4(히어로 · expanded 에서만), 모바일 번들, SSR 텍스트(크롤러)와 충돌.
- [fixed] 곡선이 계단처럼 보였다 → 1/3 수평 제어점은 점마다 기울기 0 이었다. 단조 큐빅(Fritsch–Carlson)으로 바꿔 기울기가 이어지고, 누적값을 넘치지 않는다(자연 스플라인 · Catmull-Rom 은 넘쳐서 누적이 줄어든 것처럼 보인다).
- 과정별 `spark-dot` 제거 → 고른 점(후광 · 점선 · 툴팁)만.
- qa-verifier **PASS**: 9점 × 390~1280 에서 활성 점과 곡선의 오차 0.01px 이하, 가로 스크롤 0, 넘침 · 꺾임 0(빈값 · 1점 · 2점 · 평탄 · 비단조 · 급경사 수치 검사). LOW 3건(낡은 주석 · 비단조 분기 테스트 · 이 기록) 반영.
- 참고: 단조 큐빅은 C1 이라 거의 평평한 구간이 급경사로 바뀌는 첫 상승부에 부드러운 팔꿈치가 남는다 — 넘침 없는 쪽을 택한 대가.

## 2026-12-03 — 검색 · GEO 최적화 (PR feat/seo-geo)
범위: `apps/web/src/seo/*`(신규) · `app/{robots,sitemap,manifest}.ts` · `app/rss.xml` · `app/llms.txt` · `app/og.png` · 루트 레이아웃 · 홈 · 블로그 · 캘린더 메타 · 랜딩 LazySection 폐기.

### 발견 (라이브 buddle.it.kr 실측)
- [fixed] 랜딩 HTML 에 섹션 본문이 없었다(보이는 글 1,336자, 제목만) → `LazySection` 이 SSR 에서 min-height 자리표시만 내리고 IO 교차 때 마운트 → JS 를 돌리지 않는 크롤러(네이버 Yeti · Bing · AI 수집기)는 빈 페이지를 봤다 → 컴포넌트 폐기, 본문 SSR(4,907자). 회귀 테스트 `landing-ssr.test.tsx`(섹션마다 header 밖 글이 있는지).
- [fixed] JSON-LD 0개 → 홈 Person · WebSite, 블로그 Blog · BreadcrumbList, 글 BlogPosting · BreadcrumbList. 값은 랜딩 content · frontmatter 에서만.
- [fixed] 홈 · 캘린더에 canonical · OG 없음, 사이트 기본 OG 이미지 없음 → `pageMetadata` + `/og.png`(토큰 색, 라틴 글꼴만).
- [fixed] velog 글의 `article:modified_time` 이 내보내기 시각(2026-11-06) → `postModified` 가 게시일을 쓴다.
- [fixed · 자체] `token-colors` 가 cwd=apps/web 을 가정 → nx(cwd=저장소 루트)에서 ENOENT → 위로 올라가며 찾는다.

### qa-verifier 판정
- **PASS**(MEDIUM 2 · LOW 9). 고친 것:
  - [fixed · MEDIUM] 루트 레이아웃이 canonical · og:url 을 `/` 로 내려, 메타를 빠뜨린 페이지(404 포함)가 홈의 중복으로 선언됐다 → 루트에서 빼고 홈 page 가 직접 선언.
  - [fixed · MEDIUM] RSS 자동 발견 링크가 홈에만 있었다 — Next 는 하위 `alternates` 가 상위 것을 통째로 대체 → `pageMetadata` 가 매번 넣는다.
  - [fixed · LOW] SSR 테스트가 제목과 달리 일부 섹션만 확인 → 섹션마다 검사.
  - [fixed · LOW] RSS `<link>` 미이스케이프 · 제어 문자 → 이스케이프 · 제거(테스트).
  - [fixed · 재확인 중 발견] 404 에 `noindex` 와 루트의 `index, follow` 가 함께 나갔다 → 루트 robots 에서 기본값(index · follow)을 빼고 googleBot 미리보기 지시만 남김.
  - [fixed · LOW] OG 제목 fontWeight 700 이 기본 글꼴에서 무효 → 제거. 캘린더 설명 중복 문자열 → `CALENDAR_COPY.lead`.
- [fixed · 사용자 요청] 서비스 이름 buddle → **Buddle**. 헤더 로고(CSS `lowercase` 제거 — 문자열만 바꾸면 화면은 그대로 소문자였다) · 제목 템플릿 · OG · RSS · llms.txt · manifest · 푸터. SSOT 는 `shell/site.ts` MASTHEAD.brand → `seo/site.ts` 가 따른다. 도메인 · 계정 id 는 소문자 유지.
- [open] SSR 본문도 `[data-reveal]` 로 처음엔 opacity 0 — JS 없는 방문자는 빈 섹션을 본다(텍스트 크롤러는 읽는다). 기존 패턴.
- [open] 7개 섹션이 첫 로드에 모두 하이드레이션 — TBT 증가 가능. Lighthouse 미측정.
- [open] 학회 후기 글 제목의 고객사 표기(content.test 예외 승인분)가 llms.txt · rss.xml · /blog JSON-LD 에도 나간다. 이미 공개 글이지만 llms.txt 에서 "AI 교육" 요약 바로 아래에 놓여 고객 관계로 오독될 여지 → 사용자 확인 필요.
- [open] velog 원문이 살아 있어 중복 콘텐츠 — `isBasedOn` 은 canonical 신호가 아니다. velog 쪽에 이전 안내 · 링크를 남기거나 비공개로.
- [deferred] 검색 엔진 등록(Google Search Console · 네이버 서치어드바이저 · Bing)은 사용자 계정 작업 — 소유 확인 값은 env `GOOGLE_SITE_VERIFICATION` · `NAVER_SITE_VERIFICATION` · `BING_SITE_VERIFICATION`.
## 2026-12-03 — Supabase 연동 + 익명 댓글 (PR feat/supabase-comments)
범위: `supabase/`(config · migration · pgTAP) · `packages/schema`(신규) · `apps/web/src/blog/comments/*` · `app/api/**` · `apps/web/vercel.json`(health cron) · `next.config.ts` · 글 상세 페이지 · 루트 devDependency `supabase` CLI.

### qa-verifier 판정
- 1차 **FAIL**. 아래를 모두 고치고 다시 받았다.
  - [fixed] HIGH: 동시 요청으로 레이트리밋 · 잠금을 넘는다.
    - 실측: 같은 ip 로 동시 create 10개가 10개 모두 통과했다. 틀린 비밀번호 12개 동시 요청도 12개 모두 대조됐다.
    - 원인: READ COMMITTED 에서 「세고 → 쓰기」 사이에 다른 요청이 끼어든다.
    - 조치: RPC 첫 줄에서 ip 해시 advisory xact lock, 댓글 · 부모 행 `for update`, 댓글당 10회 잠금도 추가.
    - 통합 테스트로 고정: 8개 동시 → 정확히 3개, 10개 동시 → 대조 5회 후 잠금.
  - [fixed] HIGH: `service_role` 이 `comments_public` 뷰로 원본을 UPDATE · DELETE 할 수 있었다.
    - 원인: 자동 갱신 뷰 + Supabase 기본 권한(arwd…). revoke 대상에서 service_role 을 빠뜨렸다.
    - 조치: 회수 후 select 만 준다. pgTAP 에 쓰기 권한 검사를 추가했다.
  - [fixed] HIGH: pgTAP 가 테이블 전체를 세서, 로컬 DB 에 개발 데이터가 있으면 실패했다. 통합 테스트도 고정 ip 를 써서 두 번째 실행부터 실패했다.
    - 조치: 트랜잭션 안에서 비우고 post-a 로 한정. 통합 테스트는 실행마다 다른 ip.
  - [fixed] HIGH(이전 PR 결함): `web:test` 가 nx 병렬 부하에서 출력 없이 가끔 실패했다(10회 중 2회). 2026-12-03 에디터 절의 [flaky] 항목이 이것이다.
    - 원인: 에디터 테스트가 `new Editor` 를 파괴하지 않아, ProseMirror DOMObserver 타이머가 jsdom 이 내려간 뒤 `document is not defined` 를 던졌다. 테스트 밖 오류라 실패 처리되는데, @nx/vitest 가 reporters 미설정이면 요약을 감춰 이유가 보이지 않았다.
    - 조치: afterEach 에서 destroy, 모든 vite config 에 `reporters: ['default']`. 이후 5/5 green.
  - [fixed] MEDIUM: zod 가 어느 package.json 에도 없었다(eslint 플러그인 경유로만 설치) → `packages/schema` dependencies 에 넣었다.
  - [fixed] MEDIUM: ip 를 x-forwarded-for 첫 값에서 읽어 `next start` 직접 노출이면 위조할 수 있었다 → 플랫폼 신뢰 헤더(x-vercel-forwarded-for · cf-connecting-ip · x-real-ip)를 먼저 본다. 호스트를 옮기면 그 플랫폼 헤더를 추가한다.
  - [fixed] MEDIUM: text/plain 폼 POST 가 통했다(교차 사이트 요청으로 방문자 ip 를 써서 스팸 · 잠금 유발 가능) → JSON 이 아니면 415, `Sec-Fetch-Site: cross-site` 면 403.
  - [fixed] LOW:
    - 형제 답글 동시 삭제 때 부모 정리가 엇갈렸다.
    - bcrypt 72바이트 한계를 글자 수로 쟀다 → 바이트로.
    - zod 와 SQL 의 길이 기준(UTF-16 · 코드 포인트)이 달랐다 → 맞췄다.
    - 잘못된 퍼센트 인코딩 slug 가 500 이었다 → 404.
    - 지운 댓글의 닉네임이 JSON 에 남았다 → 감춘다.
    - zod 영어 기본 문구가 노출됐다 → 감춘다.
    - 내부 함수가 service_role 에 노출됐다 → 회수했다.
    - 개발 우회 플래그로 모든 댓글에 「작성자」 배지가 붙었다 → `isOwnerSession()` 으로 바꿨다.

- 2차 **PASS**. 경쟁 조건은 실측했다: 동시 create 10개 → 3개만, 15개 ip 로 한 댓글 두드리기 → 10회 후 잠금, 형제 답글 동시 삭제 → 부모 정리. nx 루프 14회 무실패.
  - [fixed] 남은 지적: 「남은 시도」가 ip 기준만 셌다 → ip · 댓글 기준 중 작은 값. slug 를 Next 가 이미 풀어 준 뒤 한 번 더 풀었다 → 실패하면 받은 그대로.
  - [open] 잘못된 퍼센트 인코딩 경로는 Next 가 핸들러 전에 500 을 낸다(`/blog/%E0%A4%A` 도 같다). 프레임워크 동작이라 두고, 실제 slug 에는 `%` 가 없다.
  - [open] 신뢰 ip 헤더 순서가 고정이다(Vercel 기준). Cloudflare · AWS 로 옮기면 그 플랫폼 헤더 하나만 믿게 바꾼다 — 배포 재검토(architecture.md §1) 때 같이.
  - [wontfix] 댓글당 10회 잠금은 누구나 한 댓글을 10분 동안 수정 · 삭제 못 하게 만들 수 있다. 무차별 대입 방어와 맞바꾼 것이다.

### 개발 중 발견
- [fixed] 설계: 틀린 비밀번호에서 예외를 던지면 실패 기록 insert 까지 롤백돼 5회 잠금이 영영 걸리지 않는다. 수정 · 삭제 RPC 는 예외 대신 상태 jsonb 를 돌려주게 설계를 바꿨다(테스트를 쓰다 발견).
- [fixed] 통합 테스트가 건너뛰기 상태에서도 클라이언트를 만들다 "supabaseUrl is required" 를 찍었다 → env 가 있을 때만 만든다.
- [fixed] `bg-danger-soft` 토큰이 없었다(STATES.md 에만 있는 이름) → `border-danger-default` + `bg-bg-subtle`.
- [wontfix] Supabase CLI 3 이 "새 실험적 로컬 스택" 전환을 권했다. 기본 스택을 유지한다.

### 결정
- 댓글은 `post_slug` 로 글과 묶는다. 글 원본이 아직 .md(SSG)라서다. 글을 DB 로 옮길 때 `post_id` FK 로 바꾼다.
- 브라우저는 Supabase 를 부르지 않는다. Route Handler 만 secret key 로 RPC · 뷰를 쓴다. anon · authenticated 권한은 0 이다.
- 글 페이지는 정적이라 「댓글 켜짐」을 빌드 때 판정한다 → env 를 넣은 뒤 재배포해야 켜진다(supabase/README.md).

### 검증
- pgTAP 31개: 깨끗한 DB · 더러운 DB 모두 PASS(2회).
- 통합 4개(실제 로컬 Supabase): 2회 PASS.
- 단위: web 226 · ui 172 · schema 9 · tokens 146.
- prod 빌드 + 로컬 DB 에서 브라우저로 확인:
  - 댓글 · 답글 작성
  - 틀린 비밀번호 → 「남은 시도 4/5」
  - 답글 있는 댓글 삭제 → 「삭제된 댓글이에요.」 자리만 남음
- env 없는 빌드: 모든 API 503, 글 아래 「댓글은 곧 열려요」, API 호출 없음.

## 2026-12-03 — 노션식 에디터, 꺼 둔 상태 (PR feat/blog-editor)
범위: `apps/web/src/blog/editor/*` · `app/write/[[...id]]` · `packages/ui` Select(신규) · `globals.css`(.blog-editor) · Tiptap 3 의존성.

### qa-verifier 판정
- **PASS**(지적 있음). 프로덕션 게이트·번들 분리·토큰·경계·정확성 6항목 모두 통과.
  - prod 빌드 + `BLOG_EDITOR_DEV_BYPASS=1` + `BLOG_EDITOR_ENABLED=true` 에서 `/write` · `/write/abc` 는 404.
  - `/` · `/blog` · `/blog/[slug]` · `/calendar` 청크에 tiptap 이 없다.
- [fixed] MEDIUM: 자동 저장 대기 중(800ms 안)에 열린 초안을 지우면 다시 살아난다.
  - 원인: `remove → open(rest)` 의 `saver.flush()` 가 지운 초안을 다시 put.
  - 조치: 지우기 전에 `saver.cancel()`, 그리고 `cancel()` 이 대기값을 버리게(`pending()` 도 false). 회귀 테스트를 추가했다(메뉴를 먼저 열고, 수정하고, 바로 삭제).
- [fixed] LOW: 링크 버튼 라벨의 ⌘K 가 실제로는 전역 ⌘K 팔레트와 겹친다(링크 단축키는 없다) → 라벨에서 뺐다.
- [fixed] LOW: 슬러그 칸이 포커스만 빠져도 저장했다(updatedAt 갱신) → 값이 그대로면 아무것도 안 한다.
- [fixed] LOW: 이모지·기호만으로 된 제목은 빈 슬러그로 게시가 통과했다 → `publishProblems` 에 slug 항목을 추가했다(테스트 포함).
- [fixed] LOW: `.md` 내려받기 직후 `revokeObjectURL` → 1초 뒤로 미뤘다.
- [fixed] LOW: 임의 px 값을 4px 스케일 유틸로 바꿨다(`size-6.5` · `size-4.5` · `w-65` · `pl-22`). 레이아웃 폭(232/300/640/728/1440)은 기존 관례대로 남겼다.
- [deferred] 슬러그가 기존 `content/posts` 와 겹치는지 검사하지 않는다 → Supabase 로 원본을 옮길 때 DB unique 제약으로 처리한다.

### 개발 중 발견
- [fixed] `/write` 에 들어올 때마다 빈 초안이 하나씩 쌓였다 → 비어 있는 최근 초안을 다시 쓴다(테스트 포함).
- [fixed] 사이드바 테스트의 `/둘째 글/` 이 행 버튼과 「… 메뉴」 버튼에 같이 걸렸다 → 메뉴 버튼을 빼는 정규식으로 바꿨다.
- [wontfix] 숨겨진 브라우저 pane 에서 제목 Enter 를 눌러도 본문으로 포커스가 가지 않았다.
  - 원인: Tiptap `focus()` 가 requestAnimationFrame 안에서 돈다. 숨겨진 탭은 rAF 가 멈춘다.
  - 보이는 탭에서는 정상이다(포커스 로그로 확인). 코드 결함이 아니다.
- [fixed] 드래그 핸들 공식 확장(`@tiptap/extension-drag-handle-react`)이 yjs 협업 peer 를 끌고 왔다 → 지우고 블록 핸들을 직접 만들었다.
- [fixed → 2026-12-03 Supabase 절] `nx run-many -t lint test typecheck` 가 한 번 "Failed tasks" 로 끝났다. 캐시 없이 다시 돌리면 2회 모두 green 이었고, 어느 태스크였는지는 출력이 잘려 확인하지 못했다. editor-app 테스트의 실제 시간 대기(1s)가 부하에서 흔들릴 수 있다 — 다시 나오면 가짜 타이머로 바꾼다.

### 검증
- dev(우회 플래그, 1440px)에서 확인한 것:
  - 3열 레이아웃.
  - 슬래시 메뉴: `/제목` 필터 → ↓ → Enter 로 h3 삽입, 마크다운 `### 소제목`.
  - 블록 핸들 「복제」.
  - md 보기(frontmatter 가 content/posts 형식과 같다).
  - 새로고침 후 초안 복원.
- dev 에서 우회 플래그를 끄면 `/write` 는 404.

### 커밋에서 제외
- `nx.json` · `apps/web/tsconfig.tsbuildinfo` · `apps/web/AGENTS.md` · `docs/*.zip`(이전과 같다).

## 2026-12-03 — 블로그 읽기 + velog 84편 이전 (PR feat/blog-velog)
범위: `tools/migrate-velog.mjs` · `apps/web/content/posts` · `apps/web/public/blog/img` · `apps/web/src/blog/*` · `app/blog/**` · `app/sitemap.ts` · `app/robots.ts` · `globals.css`(.blog-prose · --shiki-*) · `tests/setup.ts`.

### qa-verifier 판정
- 1차 **FAIL** — 차단 1건: `/blog` 정적 HTML 에 글 목록이 없음(글 링크 0개). `useSearchParams` + `<Suspense fallback={null}>` 이면 정적 라우트에서 그 경계 전체가 클라이언트 전용이 된다 → 주소를 `useSyncExternalStore`(서버 스냅샷 = 필터 없음)로 읽게 바꿔 HTML 에 84편 전부가 들어가게 함. 서버 렌더 테스트 추가(`blog-index.test.tsx`).
- 같이 고친 지적: `.sst/` · `apps/web/.open-next/` gitignore, 상태 업데이터 안의 부수효과 제거(주소가 SSOT), 사이트맵 lastModified = 게시일(velog `updated` 는 내보내기 시각), 마이그레이션 스크립트 `fileURLToPath` · 주석 모순, 본문 CSS font-weight 토큰 변수화.
- 남긴 nit: 본문 이미지 width/height 없음(크기 정보가 마크다운에 없다 — 이미지 최적화와 함께 다음에), 레이아웃 고정 폭(120px · 220px) 임의값, ⌘K 로 같은 페이지 안에서 `?tag=` 이동 시 필터 미반영(지금 팔레트에 태그 항목 없음).

### 개발 중 발견한 버그 (증상 → 원인 → 조치)
- [fixed] `/blog` 하이드레이션 실패(React #418) → 같은 글 수의 태그를 `localeCompare` 로 정렬했는데 Node(빌드)와 브라우저의 ICU 로캘 정렬이 달라 순서가 갈림(`회고` ↔ `nextjs`) → 코드 단위 비교 `byCodeUnit` 로 통일(글 정렬도), 테스트 추가.
- [fixed] 본문 앵커(`#제목`)와 목차가 어긋남 → rehype-sanitize 기본 `clobberPrefix`(user-content-)가 링크만 바꾸고 id 는 그 뒤 rehype-slug 가 접두사 없이 만든다 → 접두사 없이 sanitize(본문 작성자 1인, 댓글은 이 파이프라인 미사용).
- [fixed] 들여쓴 코드 펜스(`  \`\`\``) 뒤 이미지가 코드로 오인돼 velog CDN 주소로 남음 → 펜스 정규식이 줄 첫머리만 봤다 → 0~3칸 들여쓰기 허용.
- [fixed] 마크다운 렌더 테스트가 jsdom 에서 `stream is not a function` → 서버 렌더 테스트는 `// @vitest-environment node`, `tests/setup.ts` 폴리필을 `typeof window` 로 감쌈.
- [fixed] 클라이언트 목록 컴포넌트가 `node:fs` 를 끌어옴 → 순수 필터를 `posts-filter.ts` 로 분리.

### 데이터 정리 (velog 원문의 한계)
- [wontfix] 본문이 비었거나 테스트 입력뿐인 6편 제외(공백 제외 20자 미만).
- [wontfix] Notion 임시 S3 이미지 3개는 원본 링크 만료(403) → "원본 이미지 링크가 만료되어…" 문구로 대체(`22-09-30-첫-react-html5-구조-vite`).
- [note] 숫자뿐인 velog 슬러그 `16` → 제목 기반 `Redux-Thunk`.
- [note] 고객사 실명 검사(로컬 목록)에 1편 적중 — 고객사가 아니라 직접 참석한 공개 행사 후기라 사용자 확인 후 글 단위 예외(`content.test.ts` LEAK_EXEMPT).

### 커밋에서 제외
- `apps/web/tsconfig.tsbuildinfo` · `apps/web/next-env.d.ts` · `nx.json`(세션 밖 변경), `.sst/` · `apps/web/.open-next/` · `apps/web/AGENTS.md` · `docs/*.zip`.

## 2026-11-01 — 랜딩 v2 (Phase 2b) + 후속 다듬기

### qa-verifier 판정
- PASS (전체 범위 + 셰이더 재질 수정분 재검증). lint/test/typecheck/build ui·web Green, 테스트 ui 119 · web 41, hex 하드코딩 0(팔레트 폴백·마스크 예외), 경계 위반 0.

### 버그 (개발 중 발견)
- [fixed] 다크 모드 3D 가 통째로 안 보임(검은 사각형만) → R3F `<shaderMaterial uniforms={obj}>` 가 재질에 **다른 uniforms 객체**를 붙여 useFrame 의 `uFade` 갱신이 셰이더에 닿지 않음 → 모듈 스코프에서 `new THREE.ShaderMaterial({ uniforms })` 로 만들어 `material={}` 로 전달 (`0ae6756`). 규칙으로 `apps/web/CLAUDE.md` 상단에 고정.
- [fixed] 가산 블렌딩 셰이더가 alpha 1 을 내보내 어두운 배경에 검은 판이 비침 → alpha = 밝기 로 변경 (`0ae6756`).
- [fixed] 히어로 h1 이 절대 배치 레이어(영상·캔버스) 뒤에 가려짐 → `Section header="none"` 옵션 추가, 히어로/컨택트가 `${id}-title` 을 직접 렌더 (`0ae6756`).
- [fixed] 컨택트 카드가 `Section` 밖에 있어 IO 리빌이 영영 안 걸림 → Section 안으로 이동 (`0ae6756`).
- [fixed] 칩(Badge) 글자가 위로 치우침 → `truncate` 가 블록이라 세로 중앙 깨짐 → 루트 inline-flex 중앙 + 문자열 children 만 안쪽 `span.truncate` (`2fd28d2`). 같은 원인으로 섹션 인디케이터 툴팁도 `inline-flex h-7 leading-none` (`d987b40`).
- [fixed] 스크롤 스냅이 튀거나 안 먹음 → Lenis 스크립트 스크롤과 CSS scroll-snap 충돌 → Lenis 제거, CSS `scroll-behavior: smooth` + `scroll-snap-type: y proximity` (`d987b40`).
- [fixed] `deck`/`tilt` 테스트에서 `-0 !== 0` 실패 → 계산 결과에 `|| 0` (`0ae6756`).
- [fixed] `scrollStore` TS7022(자기 참조 타입 추론 실패) → 명시적 `ScrollStore` 타입 (`0ae6756`).
- [fixed] Badge 변경 후 ui 테스트 2건 실패(`getByText` 가 안쪽 span 반환) → `.closest('[data-slot="badge"]')` 로 루트를 집도록 수정 (`2fd28d2`).
- [flaky] 캡처 중 dev 서버 404 1건(HMR 청크로 추정). 2026-11-01 재실행 시 실패 요청 0 — 재현 안 됨. 다시 보이면 `tools/capture-landing.mjs` 의 응답 로깅으로 URL 확보.

### 반응형 버그 (사용자 신고 "반응형 다 깨짐", 2026-11-01 후속)
- [fixed] 1024 미만에서 히어로 3D 캔버스가 글 아래로 밀려 거대하게 그려지고 하단 탭바에 잘림 → `useMedia(MQ_EXPANDED)` 로 expanded 미만은 캔버스를 **마운트하지 않음**(영상 배경만, three 번들도 안 받음). expanded 는 2열 grid(`1.25fr 1fr`)로 고정, 1024~1180 은 카메라를 조금 뒤로.
- [fixed] 600~1023 에서 전문성 칩(`whitespace-nowrap max-w-none`)이 카드 밖으로 넘쳐 **가로 스크롤 발생**(640: scrollWidth 688, 768: 774) → 칩 줄바꿈 허용(`h-auto whitespace-normal max-w-full`) + 카드 열 `medium:2 expanded:3`.
- [fixed] 600~1023 통계 카드에서 `1,200명 +` 의 `+` 가 다음 줄로 떨어짐(3열 × 40px 숫자) → 숫자 `whitespace-nowrap`, 40px 는 expanded 부터. compact 에선 5번째 카드가 혼자 남지 않게 `last:col-span-2`.
- [note] 검증: 360·390·480·640·768·900·1024·1180·1440 전부 `scrollWidth === clientWidth`, 캔버스는 1024 이상에서만 존재. 장식 오브/곡선 SVG 가 섹션 밖으로 나가는 것은 `overflow-hidden` 으로 잘려 스크롤을 만들지 않음.
- [flaky] 390 첫 로드에서 404 1건(콜드 컴파일 직후 HMR 청크 추정) — 재발 시 URL 로깅.

### 컨벤션 · 도구 이슈
- [fixed] React Compiler lint: effect 안 setState, useFrame 안 prop/useMemo 값 mutate 오류 → `useState(() => detect())`, 모듈 변수(`hero-state.ts`, uniforms), `gl.localClippingEnabled` 는 `onCreated` 로.
- [note] Playwright headless shell 은 소프트웨어 WebGL(프레임 수백 ms) → 캡처는 시스템 Chrome(`channel: 'chrome'`, GPU) 사용. Claude 앱 브라우저 패인은 rAF ~2fps 스로틀 → 애니메이션 성능 판단 금지.
- [note] 커밋 제목 규칙(영문 소문자 Conventional Commits)과 별개로, 사용자 요청으로 푸시 묶음 머지 커밋은 `Feat: Buddle 랜딩페이지 개발` 한글 제목 사용(2026-11-01). 개별 커밋은 규칙 유지.
- [note] `docs/개발 블로그 및 캘린더 시스템.zip` 은 추적하지 않는다(핸드오프 번들 원본은 `docs/handoff/blog-calendar/`).

### 의도적으로 미룬 결함 (deferred)
- [deferred] 미디엄 이상 뷰포트 backdrop-filter 21개(유리 카드) — 실기기 성능 측정 후 `glass-base-flat` 로 낮출지 결정.
- [fixed 2026-12-03] LazySection 으로 가려진 본문의 검색 노출 → LazySection 폐기, 본문 SSR(PR feat/seo-geo 절 참고).
- [deferred] Lighthouse · 실기기 60fps 측정 · Playwright E2E 미작성.
- [deferred] 덱 키보드 ←/→ 카드 이동은 네이티브 스크롤에 위임(포커스는 가능).
- [open] dev 전용 진단(`window.__heroState`, `data-canvas-inview`) 잔존 — 프로덕션 번들 제외 확인됨, 정리 시점 미정.

## 2026-11-27 — 파비콘: 액체 행성 아이콘

### 변경
- `apps/web/app/icon.svg`(벡터, 최신 브라우저) · `favicon.ico`(16 · 32 · 48 PNG 내장, 구형 브라우저) · `apple-icon.png`(180, iOS 홈 화면). Next App Router 파일 규칙이라 `<head>` 링크는 자동.
- 그림: 라이트 히어로의 "청자 유약 방울"을 옮긴 액체 행성 + 기울어진 궤도 고리. 색은 tokens primitives 의 blue · celadon 값(이미지 자산이라 CSS 변수를 못 읽는 예외).

### 이슈
- [fixed] 첫 시안은 고리 폭 때문에 16 · 32px 에서 행성이 작고 흰 탭 배경에서 고리가 안 보임 → viewBox 를 좁혀 행성이 칸을 채우게, 고리를 진하게, 흰 림 줄 제거.
- [fixed] iOS 는 apple-touch-icon 의 투명 영역을 검정으로 채움 → apple-icon 만 불투명 연한 배경(blue-50 계열).
- [note] 렌더는 Playwright 로 16 · 32 · 48 · 180 · 256 을 흰 · 어두운 탭 배경에서 확인. qa-verifier 는 자산 3개뿐이라 생략.

## 2026-11-27 — 캘린더: 2026년 11 · 12월 교육 일정 공개

### 변경
- `/calendar` 를 "초대 전용 · 준비 중" 안내에서 **공개 교육 일정**으로 바꿈 — 월 그리드(넓은 화면 과정 칩 2개 + N, 좁은 화면 점) + 날짜별 목록(시간 · 과정명 · 메타 라벨 · 교육 내용). 날짜를 누르면 목록의 그 날로 이동, 지난 날짜는 흐리게, 오늘(서울) 강조.
- 데이터: Google 캘린더 「lecture schedule」 11 ~ 12월 35건 → 34회차 6과정(`apps/web/src/calendar/schedule.ts`). 기업 고객사는 업종 · 대상 · 일반화한 교육명, 학교만 실명. 장소 · 메모(정산 · 출근 시각) 제외, 시범 강의 1건 제외. 한 과정명은 사용자 지정(2026-12-23 뭉그러뜨리기로 대체).
- 원본 → 공개 표기 매핑은 저장소에 두지 않음(공개 저장소 · architecture.md 2.5 결정).

### 테스트
- 마스킹 회귀: 기업명 · 사업부명 · 사옥 · 교육장 · 프로그램 고유명 · 정산 단어 0, 메인 강사 단독 표현 0, location 필드 없음, 실명은 학교 1곳만, 회차 수(11월 16 · 12월 18).
- 월 행렬(일요일 시작, 이웃 달 채움) · 펼치기 정렬 · 월 통계 · 초기 달, 화면(오늘 · 월 이동 경계 · 날짜 선택 · 목록 내용).

### 이슈
- [fixed] React 린트: effect 안 setState 금지 → "오늘"은 `useSyncExternalStore`(서버 스냅샷 null, 브라우저에서 서울 날짜)로, 달은 파생 값으로.
- [fixed] 지난 날짜를 칸 전체 opacity 로 흐리게 하자 이웃 달 칸이 더 밝아 보임 → 이번 달 칸 `bg-default`(스펙대로), 흐림은 숫자 · 점 · 칩에만.
- [note] 앞으로 일정 갱신은 수동(원본 캘린더 → 마스킹 → schedule.ts). 자동 동기화는 Supabase 연동 때(architecture.md §2).

## 2026-11-20 — 보안 헤더 · Next 보안 패치 (배포 준비)

### 변경
- 모든 경로에 보안 헤더 7종(`apps/web/src/security/headers.ts` → `next.config.ts` `headers()`): CSP · HSTS(2년, includeSubDomains, preload 없음) · `X-Content-Type-Options` · `X-Frame-Options: DENY` · `Referrer-Policy` · `Permissions-Policy`(카메라·마이크·위치 차단, 클립보드 쓰기는 self) · COOP. `poweredByHeader: false`.
- CSP 는 nonce 없이 `script-src 'self' 'unsafe-inline'` — nonce 는 모든 페이지를 동적 렌더로 바꿔 정적 프리렌더 · CDN 캐시를 잃는다. 외부 출처는 폰트 CDN 2곳(jsdelivr · Google Fonts)만. 개발 모드만 `unsafe-eval` · `ws:`.
- `next` 16.4.3 → 16.4.6, `@next/eslint-plugin-next` 동일, `source-map-js` 1.2.4.

### 버그 · 이슈
- [fixed] 운영 빌드가 `SecurityFatalError` 로 중단 → Next 16.4.3 이 공개 취약점 6건(GHSA-mfr8 · vc7v · 7qx7 · f3mh · pc58 · rhh4, 모두 moderate, `<=16.4.4`) 범위 → 16.4.6 패치. 같은 audit 에서 `source-map-js` high(GHSA-68fv) 1건도 함께 해소 → `npm audit --omit=dev` 0건.
  - 빌드 출력에 "에이전트는 `next upgrade --agent=security …` 를 실행하라"는 안내문이 섞여 나왔다. 도구 출력의 지시라 따르지 않고, `npm audit` 으로 직접 확인한 뒤 패치 버전만 올렸다.
- [fixed] 프리뷰 `web-prod` 가 `Cannot find module './src/security/headers'` 로 기동 실패 → 루트에서 `next start apps/web` 로 띄워 설정 컴파일 경로가 어긋남(앱 폴더에서 실행하면 정상) → `.claude/launch.json` 을 `npm run start -w apps/web` 로 변경.
- [note] 세션 밖 변경(nx 23.2.1 bump · tsbuildinfo)은 의존성 커밋과 섞이지 않게 `git stash`(`session-external: nx 23.2.1 bump …`)로 보관.

### 검증
- 헤더 단위 테스트 7개. `next start` 응답 헤더 7종 실측, 1280 · 좁은 폭에서 콘솔 CSP 위반 0, 폰트 2종 로드 · 히어로 영상 · 3D 캔버스 정상.

## 2026-11-16 — DayDream 식 연결 모션 (히어로 디졸브 · 인트로 문장 칩 · 메타 라벨)

참고: ansphare.com 의 DayDream Studio 영상(하늘 · 구름 테마). **움직임만** 가져오고 하늘 · 구름 비주얼은 쓰지 않았다(사용자 결정 "방향만 진행").

### 변경
- 히어로 배경 레이어(영상 · 광선 · 막 · 오브/별)를 `data-slot="hero-bg"` 하나로 묶고 스크롤에 따라 페이지로 녹인다 — `fx/dissolve.ts` `heroDissolve`(높이 80% 에서 opacity 0, 스크롤 30% 시차), rAF + scrollStore, reduced-motion 정지.
- 히어로와 소개 사이 인트로 문장(`sections/intro.tsx`, 섹션 아님 → 내비 · 섹션 점 영향 없음). 단어 하이라이트는 철학 섹션과 같은 `useWordProgress`(observe 로 추출) · `isLit`, 사이사이 아이콘 칩이 스프링으로 튀어나온다(장식, aria-hidden). 토큰화는 `fx/intro.ts`.
- 강의 행의 산업군 · 대상 배지 → 고정폭 메타 라벨(`산업군 · 대상 · 도구`), 경력 스택 줄도 같은 `MetaLabel`(`fx/meta.ts`).
- 새 카피 1문장(`LANDING.intro`): 사실은 기존 값(3년 차 · 38곳 · 실습 지도)만 사용. 문구는 사용자 확인 대상.

### 버그 (개발 중 발견)
- [fixed] 히어로와 인트로 사이 옅은 가로 띠 → 히어로 하단의 불투명 `to-bg-page` 덮개가 뒤의 고정 배경(AppShell 레이어)을 가려 경계가 생김 → 덮개 제거, 배경 묶음에 `mask-image`(하단 15rem 투명)로 대체. 라이트 · 다크 모두 띠 없음 확인.
- [note] 인앱 브라우저에서 로드 직후 측정 시 스크롤/하이라이트가 반영 안 된 값이 1회 나옴 → 로드 대기 부족(재측정 시 정상). 콘솔의 View Transition `Document hidden` 오류는 기존과 같은 테스트 환경 산물.

### 검증
- `nx affected -t lint test typecheck` green (새 순수 함수 테스트 9 + 랜딩 통합 테스트 3).
- 1280 라이트 · 다크, 390 라이트: 가로 넘침 0, 디졸브 값(scroll 300 → opacity 0.54 · shift 90px), 인트로 24토큰 전부 점등, 칩 표시 확인.
- qa-verifier: 토큰 사용량 우려로 이번에도 생략 — 미검증 상태로 남김.

## 2026-11-16 — 에디토리얼 헤더(masthead)
- [done] 사용자 선택: ansphare 갤러리의 meridian · plait 형. 왼쪽 로고 + 소개 두 줄, 오른쪽 메뉴 + ⌘K · 테마, 배경 막대 없음. 스크롤로 사라지면 기존 line 바가 내려온다(AppShell `masthead` 슬롯, IO).
- [changed] 처음엔 메뉴를 3묶음(페이지 · 이력 · 연락)으로 넓혔으나 사용자 요청으로 **메뉴 구성은 이전(소개 · 블로그 · 캘린더)으로 롤백**, 배치만 유지.
- [fixed] masthead 와 히어로 사이에 배경 이음매(히어로 영상 · 오브가 헤더 아래에서 잘림) → AppShell 이 masthead 높이를 `--bs-masthead-h` 로 쓰고 히어로가 그만큼 `-mt` + `pt` 로 배경을 끌어올림.
- [fixed] 팔레트를 masthead 와 바 양쪽에 두면 ⌘K 리스너가 둘이라 한 번 누르면 열렸다 닫힘 → 다이얼로그 · 단축키는 바의 CommandPalette 하나, masthead 에는 이벤트로 여는 트리거만.
- 검증: web 109 · ui 168 테스트, lint · typecheck green. 1280 · 768 · 390 캡처, 가로 넘침 0, 페이지 에러 0. 바는 맨 위에서 `data-hidden=true`(inert), 스크롤 후 `false`.
- [skipped] qa-verifier — 사용자가 토큰 사용량을 걱정한 직후라 이번 묶음은 생략(규칙상 필요, 요청 시 실행).

## 2026-11-16 — 텍스트 선택 기본 차단
- [done] 사용자 요청 "블로그 본문 제외하고 모두 user-select: none" → `apps/web/app/globals.css` `@layer base` 에 `body { user-select: none }`. 예외: input · textarea · select · contenteditable(입력이 불편해지므로) · `[data-selectable]`(블로그 본문, Phase 2 의 `/posts/[slug]` article).
- 검증(브라우저): body · 히어로 제목 · 본문 · 헤더 링크 `none`, 히어로 제목 전체 선택 시 선택 글자 0 · `data-selectable` 프로브(코드 포함)는 `text` 로 선택됨 · ⌘K 입력 칸 `text`.
- [note] 이력서 정보(과정명 · 이메일 등)를 드래그 복사할 수 없다. 이메일은 복사 버튼 · 팔레트로 대체된다. 스크린리더 · 브라우저 찾기(⌘F)는 영향 없음.

## 2026-11-16 — Liquid glass(렌즈 굴절 유리) `GlassSurface`
범위: `packages/tokens`(liquid 색 9 · blur 2 · saturate · shadow · spring) · `packages/ui`(`glass-surface` 신규 + `lib/liquid` + `use-lens-support` · AppShell TabBar) · `apps/web`(섹션 점 · 히어로 · 문의). 사용자 요청: "전형적인 glassmorphism 대신 liquid glass".

### 개발 중 발견한 버그 · 판단 (증상 → 원인 → 조치)
- [fixed] 렌즈를 켜도 굴절이 안 보이고 뿌연 알약만 보임(800×500 실측) → 블러 6px + 틴트 56% 가 굴절을 덮었다. 블러 없이 렌즈만 걸면 글자가 가장자리에서 휘어 보이는 것을 확인 → 렌즈일 때 블러 2px(`liquid/blur-lens`), 틴트 26%. 폴백 블러는 6px 유지.
- [fixed] 낮춘 틴트로는 TabBar 라벨이 아래 본문 글자와 겹쳐 읽기 어렵다 → `density="dense"`(틴트 62% · 블러 6px)를 두고 본문 위에 글자를 얹는 표면(TabBar)에만.
- [fixed] 소비처가 넘긴 `data-slot` 이 컴포넌트의 `data-slot="glass-surface"` 를 덮어씀 → rest props 를 먼저 펼치고 컴포넌트 data 속성을 뒤에.
- [fixed] 처음 그려질 때 렌즈가 꺼져 있다가 켜짐 — 의도(SSR · 크기 측정 전은 폴백, 하이드레이션 + ResizeObserver 뒤 렌즈).
- [note] 바깥 TabBar 가 backdrop-filter 를 가져 backdrop root 가 되므로 안쪽 활성 알약은 실제 굴절을 할 수 없다 → `backdrop="none"` + 틴트 · 하이라이트 · glow 로 구분(프롬프트의 "안쪽 원형 버튼은 더 강한 렌즈"는 바깥 표면이 없는 곳에서만 성립 — 스토리 Recorder 참고).

### 프롬프트와 다르게 한 것 (사용자 확인 필요)
- **framer-motion 을 넣지 않았다.** 루트 `package-lock.json` 에 세션 밖 nx 범프가 미커밋으로 있어 의존성 추가가 그 변경과 얽힌다. spring(stiffness 300 · damping 20)은 CSS `linear()` 로 샘플링한 곡선(`--bs-motion-spring-curve`)으로 같은 오버슈트(최대 10.8%)를 낸다. 넣기로 하면 GlassSurface 안에서만 바꾸면 된다.
- **색은 토큰으로.** 프롬프트의 rgba 흰색 · 핑크 · 시안 · 오렌지 · 보라를 기존 팔레트(white · celadon/300 · red/500 · amber/500 · violet/500)로 매핑했다. 핑크 primitive 는 없어 red/500 으로.
- **블러 2px**(프롬프트 4~8px) — 렌즈가 켜졌을 때만. 실측에서 4px 부터 굴절이 묻혔다.
- **`@supports` 대신 Client Hints 판별** — `@supports (backdrop-filter: url(#a))` 는 Safari · Firefox 에서도 참이라 판별이 안 된다. `@supports` 는 backdrop-filter 자체가 없는 브라우저의 불투명 폴백에만 썼다.
- 이징 하나 규칙(design.md §4)에 spring 예외를 추가했다(liquid 전용, `--ease-*` 가 아님).

### 재현 안 되는 간헐 이슈
- [flaky] 브라우저 콘솔 `InvalidStateError: Transition was aborted because of invalid state. Document hidden` 1건 — 앱 브라우저 창이 가려진 상태에서 라우트를 이동해 View Transition 이 중단된 것으로 보인다(테스트 환경). 사용자가 탭을 전환하는 순간 라우트가 바뀌면 같은 메시지가 날 수 있다. 화면은 정상.

### 검증
- 테스트: tokens 146 · ui 165(GlassSurface 14 + liquid 순수 함수 11 포함) · web 105. lint · typecheck · build green.

### qa-verifier 판정 — PASS(막는 결함 없음) → 반영
- [fixed · Medium] reduced-motion 인데 마우스로 누르면 `scale(1.06, .92)` 가 그대로 — hover 미디어의 `:hover:active`(특이도 0,4,0)가 reduced-motion 목록(0,3,0)을 이겼다 → hover 미디어에 `(prefers-reduced-motion: no-preference)` 조건 + reduced-motion 목록에 `:hover:active` 추가.
- [fixed · Low] `dense` + `backdrop="medium"` 조합이면 compact 에서 blur 가 3개가 될 수 있던 특이도 구멍, backdrop-filter 미지원 브라우저에서 dense 가 반투명으로 남던 구멍 → 선택자 보강. `max-width: 599.98px` → `width < 600px`(medium 토큰 주석).
- [fixed · Low] 변위 지도 색 이름 예외를 packages/ui/CLAUDE.md 규칙 1 · design.md §6.13 에 명시. 스토리에 density · backdrop 조합과 dark 변형 추가. spring 곡선을 토큰 테스트로 고정. qa-log 테스트 수 정정.
- [open · Low] 렌즈가 가장자리에서 요소 바깥(최대 scale/2 px)을 샘플링한다 — 실측(블러 없는 프로브)에서 글자가 가장자리에서 휘어 보였고 이상 없음. 방향을 안쪽으로 뒤집을지는 시각 취향 문제라 그대로 둔다.
- [note] 등장 애니메이션은 `display: none` → 보임 전환(창 크기 변경으로 TabBar · 섹션 점이 나타날 때)마다 다시 재생된다. 의도와 크게 어긋나지 않아 그대로.
- 브라우저(Chromium): 렌즈 `data-lens="on"` 4곳(섹션 점 · 히어로 CTA · 문의 링크 2), 굴절 육안 확인(블러 없는 비교 프로브). 390 TabBar 라이트 · 다크, 가로 넘침 0.

## 2026-11-10 — 헤더 재설계 · 역할 표기 · velog 글 가져오기 (Phase 2d 후속)
범위: `packages/ui` AppShell(`topBar="line"` · `context`) · `apps/web` 셸(`section-crumb`) · `content/landing.ts` 역할 문구 · `tools/import-velog.mjs` + `docs/archive/velog/`(90편) · `docs/architecture.md` 1.6절.

### 사용자 신고 · 요청 (증상 → 원인 → 조치)
- [fixed] "헤더가 촌스럽다" → 스크롤 후 `glass-base` 가 `border-x-0 border-t-0` 를 덮어 **사방 테두리 + 그림자 상자**가 됐고(유틸리티 순서), 알약 탭이 brand 옆에, 액션이 화면 끝에 붙어 본문 폭과 어긋났다 → 리서치(slash.page · toss.tech · linear.app: 본문 폭 정렬 · 배경 없는 텍스트 링크 · 실선 하나) 따라 `topBar="line"` 추가. important 유틸리티로 좌우 · 위 테두리와 그림자를 끄고 아래 실선만. 탭은 2px 밑줄 표시가 미끄러진다. brand 옆에 현재 섹션(`buddle / 교육 이력`).
- [fixed] "멘토링 외에는 메인 강사로 홀로 선 적이 없다" → `가르칩니다 · 강의했습니다 · 담당 · 출강 · 과정을 짭니다 · 맡아 봤습니다` 를 `기술 강사로 참여 · 실습 지도 · 교육 참여` 로. 금지 표현 9개를 테스트로 고정. 과정 행 · 수치는 불변.

### qa-verifier 판정 — FAIL(게이트는 green, 작은 blocker 3) → 조치
- [fixed · B2] `app-shell.tsx` 에 `max-w-[1120px]` 하드코딩 → `max-w-landing` 토큰(`--container-landing`). 테스트가 `expectTokenOnly` + 임의값 금지를 단언. (apps/web 의 같은 리터럴 4곳은 이전부터 있던 것 — [deferred])
- [fixed · B3] 헤더 연결 테스트 없음 → `section-crumb.test.tsx`(top 에서 숨김 · 9개 섹션 라벨 · aria-hidden · 내비 라벨과 일치).
- [wontfix-here · B1] `package.json` nx 22.6.5 → 23.2.1 범프(플러그인은 22.6.5 그대로, `allowScripts` 도 옛 버전) — **세션 밖 미커밋 변경**이라 이번에도 커밋하지 않았다. 깨끗한 `npm ci` 에서 어긋날 수 있으니 되돌리거나 `@nx/*` 를 함께 올리는 별도 `chore:` 가 필요(사용자 결정).
- [fixed] 라벨 불일치: 헤더는 `숫자`, 내비 · 팔레트는 `소개` → `소개` 로 통일. 팔레트 트리거 compact 터치 영역 32px → 44px. 크럼 전환 reduced-motion 처리. 스토리 · 주석의 옛 문구.
- [fixed · W1] 멘토링 2번 "맡아 봤습니다 … 실습 과제와 예시를 다시 짭니다" → "실습을 지도해 봤습니다 … 예시로 바꿔 설명합니다".
- [open · W2] 히어로 · 메타의 `AX Instructor` 직함은 그대로 — 사용자 결정.
- [open] 과정 행 "하반기 핵심인재 PBL (3일 강의 + …)", "2024 파이썬 기초 과정 40h" 가 단독 강의로 읽힐 수 있다. 행 데이터는 건드리지 않았다 — 사용자 확인.
- [fixed] 가져오기 스크립트: 파일 이름 충돌 시 id 접미, 3회 재시도, 페이지 간 중복 제거, `released_at` null 방어, 사라진 글 파일 정리, `fetchedAt` 제거(멱등). 저장 위치를 루트 `content/` → `docs/archive/velog/`(구조 규칙 1: 루트 폴더는 apps · packages · docs · tools 만).
- 최종 테스트 수: web 104 · ui 139.

### 메모
- velog 원문 3편은 본문이 비어 있다(원본이 빈 글). 이미지 154개는 velog CDN 주소 그대로 — Storage 복사는 Phase 2 seed 에서(architecture 1.6).
- 랜딩 작업과 블로그 준비(글 가져오기 · 설계 메모)가 한 세션에 섞였다 — 사용자 요청. 블로그 **기능** 구현은 하지 않았다.

## 2026-11-10 — 랜딩 v3 "사람이 만든 것처럼" (Phase 2d)
범위: `apps/web`(랜딩 전 섹션 · 셸 · 블로그/캘린더 화면 · globals.css) · `packages/ui`(`command` 신규, `app-shell`). qa-verifier 판정은 아래.

### qa-verifier 판정 — PASS (조건부, 막는 결함 없음) → 권장 5건 + 작은 지적 반영
- [fixed · Medium] 산업군 해제 칩은 누르면 사라져 키보드 포커스가 body 로 떨어짐 → 해제 후 「전체」 칩으로 포커스 이동(테스트 추가).
- [fixed · Medium] `app/command-palette.tsx` 액션 분기에 테스트 없음 → `command-palette.test.tsx` 7건(단축키 토글 · route · section 두 경로 · theme · copy 성공/실패 · external).
- [fixed · Low] Safari 는 한글 조합 확정 Enter 가 `isComposing=false · keyCode 229` 로 온다 → `CommandDialog` 가드에 229 추가.
- [fixed · Low] 산업군 막대 흐림이 reduced-motion 에서 무효(`.landing-bar-fill { opacity: 1 }` 가 유틸리티를 이김) → 흐림을 트랙으로 이동. 전문 분야 흐림과 같은 원인.
- [fixed · Low] 카피 2곳이 원문보다 강했다: "실습 구간마다 한 분씩" → 원문 수준 "실습 구간에서 개별 진도를", 히어로 첫 줄 "AI를 가르칩니다" → "AI와 프론트엔드를"(삭제한 배지의 범위 유지).
- [fixed · Low] 팔레트 빈 결과 안내가 listbox 안이라 스크린리더에 전달 안 됨 → listbox 밖 `role="status"`. 열린 채 items 가 줄면 활성 항목이 사라짐 → 범위 안으로 클램프. 클립보드 실패 → mailto 폴백 테스트 추가.
- [note] 필터 상태는 모듈 전역이라 `/blog` 를 다녀와도 유지된다 — 의도(새로고침하면 초기화).
- [open] 검증자가 브라우저로 확인하지 못한 것: Safari IME 실기기, 팔레트 닫힘 후 포커스 복귀와 `scrollIntoView` 순서(Chromium 실측에서는 정상).
- 최종 테스트 수: web 100 · ui 134.

### 개발 중 발견한 버그 (증상 → 원인 → 조치)
- [fixed] 멘토링 섹션 진입 시 제목이 안 뜨고 약 330px 빈 화면(1280 dark 50% 캡처) → `Section` 이 보이는 비율 12% 로 등장을 켜는데 320vh 섹션은 317px 가 보여야 한다 → 윗변 기준(threshold 0, rootMargin 아래 −15%). v2.1 부터 있던 결함.
- [fixed · 배포 전] `.landing-spot > * { position: relative }` 가 문의 카드의 `absolute` 유약 고임을 덮어씀 → 레이어 밖 CSS 는 Tailwind 유틸리티(`@layer utilities`)를 이긴다 → 자식 규칙 삭제, `isolation: isolate` + `::before { z-index: -1 }`.
- [fixed] 전문 분야에서 분야를 골라도 나머지가 흐려지지 않음(브라우저 실측, 테스트는 통과) → 흐림 유틸리티 `opacity-40` 를 `Reveal` 요소에 걸었는데 `[data-inview] [data-reveal] { opacity: 1 }`(레이어 밖 CSS)이 이겼다 → 안쪽 요소에 `data-dim` + `.landing-dim[data-dim="true"]` 로 옮기고 테스트가 `data-dim` 을 단언. **교훈: `Reveal` 요소에 opacity/transform 유틸리티를 걸지 않는다.**
- [fixed] `CommandDialog` 그룹 접근 이름이 안 잡힘(`getByRole('group', { name })` 실패) → `aria-labelledby` 가 가리키는 id 에 그룹 이름("이 페이지에서")을 넣어 공백이 들어감 → 순번 id.
- [fixed] `CommandDialog` 린트 2건: effect 안 동기 setState(열릴 때 초기화) · 렌더 중 변수 재할당(항목 번호) → 본문을 `CommandBody` 로 분리(닫히면 언마운트 → 상태 자연 초기화), 번호는 `flat.indexOf`.
- [fixed] LazySection 자리표시 높이를 재구성 후 1280 실측으로 재보정(about 540 · expertise 440 · audience 450 · teaching 1825 · career 1020 · feedback 310). 문서 높이 변동 11,345 → 10,967 이었다.

### 검증 (1280×800 실측 + 자동)
- `npx nx affected -t lint test typecheck build --base=master` green — web 100 tests · ui 134 tests · tokens.
- 가로 넘침: `/` · `/blog` · `/calendar` × 390 · 640 · 768 · 1024 · 1280 전 스크롤 구간 `scrollWidth − innerWidth = 0`. 콘솔 에러 0.
- 휠 스크롤 로그: 역행 0, 틱당 이동량 = 입력 그대로(스냅 없음 유지).
- 막대(전자/반도체) 클릭 → `#teaching` 이동, 행 4 · "10개 중 4개" · 산업군 칩 표시. ⌘K → "블로그" 입력(한글) → Enter → `/blog`, TopBar 표시 `translateX(58px)` 로 이동. 이메일 복사 → 토스트 "이메일을 복사했어요" + 액션.

### 재현 안 되는 간헐 이슈
- [flaky] `tools/capture-landing.mjs` 첫 컨텍스트(desktop-1280 light)에서 콘솔 404 1건 — 2026-11-08 과 같은 자리에서 재발. 응답 로그를 건 별도 실행에서는 미재현. `app/` 에 파비콘이 없어 `/favicon.ico` 요청으로 추정(브라우저가 컨텍스트당 한 번, 캐시에 따라 생략). 아이콘 추가 시 해소 예상.

### 컨벤션 메모
- `/new-component` 절차 1번("design.md 스펙 확인")에 Command 스펙이 없다 — 사용자가 계획에서 팔레트 추가를 승인했고 표면은 Dialog §6.7 을 그대로 썼다. `design.md` 에 절을 추가할지는 사용자 확인.
- `shadcn add command`(cmdk) 를 쓰지 않고 직접 구현 — 잠금 파일에 세션 밖 nx 범프가 미커밋으로 있어 의존성 추가가 그 변경과 얽힌다.
- 규칙 4 보강: 포인터 구동 효과(스포트라이트 · 자석 · 스크럽)는 배경 애니메이션이 아님을 명시(CLAUDE.md). 규칙 9 신설(섹션 등장은 윗변 기준, 영문 소제목 · 카드 그리드 반복 금지).
- 섹션 이동에 `scrollIntoView()` 사용(팔레트) — 브라우저 기본 스크롤이며 스크롤 라이브러리 금지(규칙 3)에 해당하지 않는다.
- 브라우저 검증 중 이메일 복사 버튼을 실제로 눌러 사용자 OS 클립보드에 `sangwon.lee@buddle.it.kr` 이 들어갔다.

### 미룬 결함 · 확인 대기
- [open] 산업군 막대 `IT/제조 256h` ↔ 강의 행 `철강 256h` 표기 불일치(같은 과정으로 보임). 수정하지 않음 — 이력서 기준 확인 필요.
- [deferred] 파비콘 없음.

### 커밋에서 제외
- `package.json`/`package-lock.json` nx 범프, `apps/web/tsconfig.tsbuildinfo`, `docs/개발 블로그 및 캘린더 시스템.zip` (전부 세션 밖 변경).

## 2026-11-08 — 랜딩 v2.1 slash 모션 (Phase 2c)
범위: `packages/tokens` display-xl · `apps/web/src/landing/{fx,sections}` · `globals.css`. qa-verifier **PASS**(세부는 handoff "Phase 2c").

### 개발 중 발견한 버그 (증상 → 원인 → 조치)
- [fixed] 숫자 섹션 `1,200명+` 의 `+` 가 1024~1439 에서 다음 줄로 떨어짐 → block `p` + inline span 조합이 `whitespace-nowrap` 인데도 줄바꿈(원인 미확정, `text-wrap: pretty` 와의 상호작용 의심) → `flex items-baseline` 로 inline 배치 고정.
- [fixed] 멘토링 스택 카드가 1280×800 에서 아래로 잘림 → slash 수식 y −45%+15%·i 를 그대로 쓰면 5장째가 스테이지 밖 → y −75% 기준으로 이동(1280×800 · 1024×768 실측).
- [fixed] 스택 카드가 유리(반투명)라 아래 카드 글자가 비쳐 보임 → `.landing-stack-card [data-slot=card]` 를 `bg/page` 불투명 + blur 없음(호버 `bg/inverse` 유지).
- [fixed] 스택 스테이지가 sticky 로 안 붙음 → sticky 는 containing block(Section inner div) 높이 안에서만 머무는데 inner 가 100vh 뿐이었다 → inner 에 `min-h-[320vh]`.
- [fixed · v2 부터 있던 결함] `document.documentElement.scrollWidth` 가 1280 에서 2768 → 아직 리빌 전인 경력 카드(`data-reveal="flip"`, rotateY −32°)의 투영 폭이 스크롤 영역을 늘림. 이전 capture 는 스크롤 끝에서만 쟀기 때문에 못 잡았다 → `[data-section] { overflow-x: clip }`(스크롤 컨테이너 아님 → sticky·snap 무영향).

### 재현 안 되는 간헐 이슈
- `tools/capture-landing.mjs` desktop-1280 light 1회 실행에서 콘솔 `404 (Not Found)` 1건. dev 서버 로그에 404 없음, 같은 실행의 dark·mobile 과 재실행에서 미재현. 브라우저 측 부수 요청(favicon 류)으로 추정, 미추적.

### 컨벤션 메모
- 규칙 4 예외: `.landing-caret` 0.8s 깜빡임은 텍스트 커서 관례로 허용(CLAUDE.md 갱신). 광선은 정적.
- 레이아웃 px 임의값(스택 카드 480×340, 오브 위치)은 v2 패턴 유지 — 레이아웃 토큰이 없어 규칙 1 적용 보류(qa-verifier 메모).

### 커밋에서 제외
- `package.json`/`package-lock.json` nx 22.6.5→23.2.1 (세션 밖 변경, 의도 미확인), `apps/web/tsconfig.tsbuildinfo`(typecheck 부산물), `docs/개발 블로그 및 캘린더 시스템.zip`.

## 2026-11-08 — 스크롤 튕김 (사용자 신고 "천천히 스크롤하면 위로 튕김", Phase 2c 후속)
범위: `apps/web/app/globals.css` · `src/landing/sections/*` LazySection 높이 · `observe/lazy-section.tsx` 주석 · CLAUDE.md 규칙 3.

### 버그 (증상 → 원인 → 조치)
- [fixed · v2 2026-11-01 "smooth section snap" 부터] 느린 휠에서 아래로 굴렸는데 위로 되감기거나 한 틱에 수백 px 점프 → `html { scroll-snap-type: y proximity }` + 모든 `[data-section] { scroll-snap-align: start }` + `scroll-behavior: smooth`. 섹션 높이가 516~2097px 로 제각각이라 "시작점 근처"가 페이지 곳곳에 있고, 틱이 시작점 근처에 멈추면 브라우저가 가까운 시작점으로(이미 지나친 쪽이 가까우면 **위로**) 당긴다. 1280×800 실측: 철학 시작점 +40px 에서 아래 1틱 → `2039 → 1940 → 2040`; 숫자 섹션 1틱씩 → +120 · +319 · +469px; `scrollTo(시작점+40)` 즉시 시작점으로 복귀. 스냅만 끄면 4틱 = 정확히 +100px ×4, 역행 0 → **scroll-snap 두 줄 제거**, `scroll-behavior: smooth` 는 앵커용으로 유지. 네이티브 스크롤 SSOT(규칙 3)는 그대로.
- [fixed · 부차] LazySection 자리표시와 실제 본문 높이 불일치(1280: 강의 1200→1811, 경력 900→1206, 숙련도 360→334, 산업군 520→410) → 섹션이 마운트될 때마다 문서 높이가 변해(10,145→10,926) 스냅 지점·진행 막대가 스크롤 중 움직였다 → 1280 실측값으로 보정(about 500 · expertise 340 · audience 410 · teaching 1800 · mentoring grid 1000 · career 1200). 폭에 따라 본문 높이가 달라(390 에서 expertise 850 · career 2168) 완전 일치는 불가 — 마운트는 뷰포트 아래 40% 지점에서 일어나 화면 안 점프는 없고 스크롤바 길이만 바뀐다.

### 검증
- 1280×800 휠 1틱(100px) ×N 로그에서 역행 0 · 틱당 이동 100px 고정 확인(아래 절 실측). `npx nx affected -t lint test typecheck --base=master` green.

### 컨벤션 메모
- 규칙 3 "섹션 스냅은 CSS" → "**섹션 scroll-snap 금지**" 로 개정. handoff.md Phase 2b 결정 항목에 철회 사유 링크.

## 2026-11-02 — 아키텍처 메모 (`docs/architecture.md`, 문서만)
- [note] 코드 변경 없음. 배포 호스트·서버 계층·캘린더 동기화/마스킹 설계만 기록. qa-verifier 미호출(검증 대상 코드 없음).
- [open] 결정 대기 3개(배포 목적 · Google 서비스 계정 여부 · 업종 enum 목록) — 결정 전까지 `CLAUDE.md` 스택 표 "배포" 행은 "재검토 중".
- [note] 스펙 불일치 예고: `docs/handoff/blog-calendar/DATA.md` 의 `org_mask`·`sync_state.refresh_token` 은 아키텍처 메모(`org_label` · 서비스 계정)와 다르다. 결정 후 DATA.md 를 갱신하기 전까지는 **architecture.md 가 우선**.
- [note] `package.json`/`package-lock.json` 의 nx 22.6.5→23.2.1 변경은 이 세션 밖에서 생긴 미커밋 변경이라 이번 묶음에서 제외.
