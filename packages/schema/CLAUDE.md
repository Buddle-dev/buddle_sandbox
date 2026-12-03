# packages/schema — 패키지 규칙

브라우저 ↔ 서버(Route Handler) JSON 계약의 SSOT. zod 4. `docs/architecture.md` §1.5 「그때를 위해 지금 지킬 경계」.

## 규칙
1. 순수 TS + zod 만 쓴다. React · Next · Node API(`node:*`) · Supabase 를 import 하지 않는다. 브라우저와 서버가 같이 번들한다.
2. 검증 메시지는 화면에 그대로 나가는 한국어 문구다(STATES.md 말투).
3. DB 제약과 같은 숫자를 쓴다(`COMMENT_MAX` = SQL `comments_body_check`). 한쪽을 바꾸면 다른 쪽과 테스트도 같이 바꾼다.
4. 나중에 Python(FastAPI)이 들어오면 pydantic 으로 이 계약을 미러한다. 필드 이름을 바꾸는 것은 계약을 깨는 변경이다.
5. 실패 테스트를 먼저 쓴다(`tests/*.test.ts`, node 환경).

## 명령
```bash
npx nx test schema
npx nx run-many -t lint test typecheck -p schema
```
