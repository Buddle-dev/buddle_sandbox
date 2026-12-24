# packages/game-catalog — 패키지 규칙

게임 목록과 비밀 링크 id 계산. web(`/games` 목록)과 games zone(`apps/games` 빌드)이 같이 쓴다. 태그 `scope:shared type:util`.

## 규칙
1. **id 를 파일에 적지 않는다.** 저장소가 공개다. id 는 `gameId(GAMES_ID_SECRET, slug, rev)` 로만 얻는다. 테스트에도 실제 비밀값 · 실제 id 를 넣지 않는다.
2. 서버 · 빌드 전용(`node:crypto`). 클라이언트 컴포넌트에서 import 하지 않는다 — 필요한 값은 서버 컴포넌트가 계산해 props 로 넘긴다.
3. 내부 import 는 확장자(`.ts`)를 붙인다. `apps/games/build.mjs` 가 Node 로 이 소스를 직접 읽는다(타입 스트리핑).
4. `gameId` 의 입력 형식(`slug\nrev`)이나 길이를 바꾸면 **배포된 모든 링크가 바뀐다.** 계약을 깨는 변경이다.
5. 링크 폐기: 해당 게임 `rev` 를 올린다. 전부 폐기: env 비밀값을 바꾼다.

## 명령
```bash
npx nx test game-catalog
```
