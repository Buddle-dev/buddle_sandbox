# games zone — 운영 켜는 절차

`buddle.it.kr/games/<id>` 로 게임을 연다. 주소를 아는 사람은 로그인 없이 들어오고, 목록(`/games`)은 소유자만 본다.
구조와 결정 근거는 `docs/architecture.md` §1.7, 규칙은 `CLAUDE.md`.

## 동작
| 주소 | 누가 | 어디서 |
|---|---|---|
| `/games` | 내 Google 계정으로 로그인한 나만. 그 외 404 | apps/web (Next) |
| `/games/<id>` | 주소를 아는 사람 누구나 | 이 zone (정적 파일, 안에서는 `/games/<id>/` 폴더) |
| `/games/space-kart` · 틀린 id | 404 | — |

id = `HMAC-SHA256(GAMES_ID_SECRET, "<slug>\n<rev>")` 의 base64url 앞 22자(`packages/game-catalog/src/game-id.ts`). 저장소에는 slug 만 있고 id 는 없다.

## 로컬
```bash
# apps/games/.env.local 과 apps/web/.env.local 에 같은 값
#   GAMES_ID_SECRET=<openssl rand -hex 32>
# apps/web/.env.local 에 추가
#   GAMES_ZONE_URL=http://localhost:5190
#   OWNER_DEV_BYPASS=1        ← 로그인 없이 /games 목록 보기(개발 서버 전용)
npx nx build games && npx nx preview games   # :5190
npx nx dev web                               # :3000 → http://localhost:3000/games
```

## 운영 — 계정 · 키는 직접 한다
### 1. 비밀값
```bash
openssl rand -hex 32
```
이 값이 모든 게임 주소의 뿌리다. 두 Vercel 프로젝트에 **같은 값**을 넣는다. 잃어버리거나 바꾸면 공유한 주소가 전부 바뀐다.

### 2. Vercel — games 프로젝트 추가
- New Project → 같은 저장소 → Root Directory `apps/games`. 나머지는 `vercel.json` 이 정한다.
- Environment Variables: `GAMES_ID_SECRET`.
- Node 는 24.x 여야 한다(`package.json` engines 가 고른다). `build.mjs` 가 `.ts` 를 Node 의 타입 스트리핑으로 직접 읽는다 — 22.18 미만에서는 빌드가 실패한다.
- 배포 후 주소(`https://<games-project>.vercel.app`)를 적어 둔다. 이 주소로 직접 들어와도 id 를 모르면 404 다.

### 3. Vercel — web 프로젝트 env (Production · Preview)
| 이름 | 값 |
|---|---|
| `GAMES_ID_SECRET` | 2번과 같은 값 |
| `GAMES_ZONE_URL` | 2번의 배포 주소 |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase Settings → API Keys 의 publishable key(`sb_publishable_…`). secret 키가 아니다 |
| `OWNER_USER_ID` | 5번에서 얻는다 |

`SUPABASE_URL` 은 댓글 때 넣은 값을 그대로 쓴다. 넣은 뒤 **재배포**한다(rewrite 는 빌드 때 env 를 읽는다).

### 4. Google 로그인
1. Google Cloud Console → APIs & Services → Credentials → OAuth client ID(Web application).
   Authorized redirect URI: `https://<ref>.supabase.co/auth/v1/callback`
2. Supabase → Authentication → Sign In / Providers → Google 에 Client ID · Secret 을 넣고 켠다.
3. Supabase → Authentication → URL Configuration
   - Site URL `https://buddle.it.kr`
   - Redirect URLs `https://buddle.it.kr/api/auth/callback`

### 5. 내 user id
`https://buddle.it.kr/login` 에서 한 번 로그인한다(이때는 「열 수 있는 화면이 없어요」가 나온다).
Supabase → Authentication → Users 에서 내 행의 User UID 를 복사해 `OWNER_USER_ID` 로 넣고 재배포한다.
다른 사람도 Google 로 로그인은 할 수 있지만 id 가 달라 아무것도 열리지 않는다.

### 6. 확인
- `https://buddle.it.kr/games` → 로그아웃 상태 404, 로그인하면 목록
- 목록의 주소를 시크릿 창에서 열기 → 게임
- `https://buddle.it.kr/games/space-kart` → 404

## 공유한 주소 막기
- 게임 하나: `packages/game-catalog/src/catalog.ts` 에서 그 게임의 `rev` 를 1 올리고 배포. 옛 주소는 404.
- 전부: `GAMES_ID_SECRET` 을 두 프로젝트에서 같이 바꾸고 둘 다 재배포.

## 알아 둘 한계
- **게임 코드는 buddle.it.kr 출처에서 돈다.** 같은 출처라 게임 JS 가 메인 사이트의 localStorage 를 읽고, 내가 로그인한 브라우저에서는 `/games` 목록도 fetch 할 수 있다(세션 쿠키 자체는 httpOnly 라 못 읽는다). AI 가 만든 게임은 올리기 전에 외부 통신 · 쿠키 · storage 접근을 읽어 본다(`CLAUDE.md` 규칙 7).
- 주소를 받은 사람이 다시 퍼뜨리는 것은 못 막는다. 필요하면 rev 를 올린다.
- 저장소가 공개라 게임 **소스**는 누구나 본다. 숨기는 것은 배포된 주소뿐이다.
- 같은 도메인 rewrite 라 게임 전송량은 web 프로젝트의 CDN 을 지난다(게임 1회 로드 ≈ 9MB).
