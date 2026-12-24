# supabase — 블로그 DB (댓글부터)

스키마의 SSOT 는 `migrations/*.sql` 이다. Next Route Handler 만 이 DB 를 부른다(브라우저 직접 호출 없음, `docs/architecture.md` §1.5).

## 로컬 (Docker 필요)
```bash
npx supabase start          # 첫 실행은 이미지 내려받기로 몇 분 걸린다
npx supabase test db        # pgTAP — supabase/tests/*.test.sql
npx supabase status -o env  # 로컬 URL · 키(모든 설치에 같은 공개 데모 키)
npx supabase stop
```

앱을 로컬 DB 에 붙여 보려면 `apps/web/.env.local` 에 넣는다. 이 파일은 커밋하지 않는다.
```
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SECRET_KEY=<status 의 SECRET_KEY>
COMMENT_IP_SALT=<16자 이상 아무 문자열>
```

통합 테스트(실제 DB 왕복)는 다음처럼 돌린다.
```bash
SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_SECRET_KEY=… SUPABASE_TEST_PUBLISHABLE_KEY=… \
  npx vitest run apps/web/src/blog/comments --root apps/web
```

## 운영 켜기 — 계정 · 키는 사용자가 직접 한다
1. supabase.com 에서 프로젝트를 만든다. 리전은 Northeast Asia (Seoul).
2. 스키마를 올린다. CLI 로그인을 한 번 하고 → link → push.
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
3. Vercel → Project → Settings → Environment Variables 에 **Production · Preview** 로 넣는다. 셋 다 **NEXT_PUBLIC_ 를 붙이지 않는다**.
   - `SUPABASE_URL` = `https://<ref>.supabase.co`
   - `SUPABASE_SECRET_KEY` = Settings → API Keys 의 **secret key**(`sb_secret_…`). publishable 키가 아니다.
   - `COMMENT_IP_SALT` = 임의 문자열 32자 이상. 예: `openssl rand -hex 24`
   - (선택) `CRON_SECRET` = 임의 문자열. 넣으면 `/api/health` 가 Vercel Cron 의 Bearer 만 받는다.
4. 재배포한다. 글 페이지는 정적이라 env 를 **빌드 때** 읽는다. env 만 넣고 재배포하지 않으면 「댓글은 곧 열려요」가 그대로 보인다.
5. 확인한다.
   - `https://buddle.it.kr/api/health` → `{"ok":true,"db":"ok"}`
   - 아무 글 아래에서 댓글 남기기 · 수정 · 삭제

## 로그인(Auth) — 소유자 전용 화면(/games · /write)
DB 스키마는 필요 없다(Supabase Auth 의 `auth.users` 만 쓴다). 켜는 절차는 `apps/games/README.md` 4~5번.
- env: `SUPABASE_PUBLISHABLE_KEY`(publishable 키 — 세션 쿠키 클라이언트용. secret 키를 넣으면 로그인이 꺼진다) · `OWNER_USER_ID`(내 User UID).
- Google 로 누구나 로그인은 되지만(`auth.users` 에 행이 생긴다) user id 가 `OWNER_USER_ID` 와 다르면 아무것도 열리지 않는다. 가입 자체를 막고 싶으면 Authentication → Sign In / Providers 에서 "Allow new users to sign up" 을 내 계정을 만든 뒤 끈다.

## 휴면 방지
무료 티어는 7일 동안 요청이 없으면 일시정지된다. `apps/web/vercel.json` 의 Cron 이 매일 03:00 KST(18:00 UTC)에 `/api/health` → `public.health()` 를 부른다.

## 테이블 · 함수 (20261203000000_comments.sql)
| 이름 | 역할 |
|---|---|
| `comments` | 원본. 아무 역할도 직접 못 읽는다(RLS 정책 0개 + 권한 회수) |
| `comment_attempts` | 비밀번호 실패 기록. 10분 안에 ip 해시당 5회 또는 댓글당 10회면 잠금 |
| `comments_public` · `comment_counts` 뷰 | 비밀번호 · ip 해시를 뺀 공개 형태. service_role 만 select |
| `create_comment` · `update_comment` · `delete_comment` RPC | 규칙 전부: 1,000자 · 1분 3개 · 답글 1단계 · 소프트 삭제. 수정 · 삭제는 예외 대신 상태 jsonb 를 돌려준다 — 예외를 던지면 실패 기록까지 롤백된다 |
| `_comment_ip_lock` | 같은 ip 해시의 요청을 트랜잭션 끝까지 줄 세우는 advisory lock. 없으면 동시 요청 10개가 「1분 3개」를 모두 통과했다 |
| `health()` | Cron 용 |

댓글은 지금 `post_slug` 로 글과 묶는다. 글 원본이 아직 저장소의 .md 이기 때문이다. 글을 DB(`posts`)로 옮길 때 `post_id` FK 로 바꾼다.
