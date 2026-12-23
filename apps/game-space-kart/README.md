# 별똥별 그랑프리

우주의 무지개 다리를 달리는 만화풍 3D 카트 레이스. 브라우저에서 돌아간다.

```bash
npm install                    # 저장소 루트에서
npx nx dev game-space-kart   # http://localhost:5180
npx nx build games           # zone 빌드(apps/games/dist/games/<id>/)
npx nx test game-space-kart  # 화면 없이 전체 레이스 9판을 돌려 규칙 검증
```

## 조작

| 키 | 동작 |
| --- | --- |
| 방향키 / WASD | 운전 |
| Space / Shift | 드리프트(핸들과 함께), 점프대에서 공중에 뜨면 묘기 |
| X | 부스터 (게이지가 차면 1개, 최대 2개) |
| Z | 아이템 |
| C / Esc / M | 뒤 보기 / 일시정지 / 소리 |

게임패드도 인식한다(표준 배열). 출발 신호 0.6초 전 안쪽에 가속을 밟으면 로켓 스타트.

## 구조

- `src/sim/track.ts` 코스 모양과 포털·발판·아이템 위치. 물리는 "중심선 거리 s, 좌우 d, 높이 h"로 계산해서 길이 뒤집혀도 똑같이 동작한다.
- `src/sim/race.ts` 주행, 드리프트, 아이템, AI. 화면 코드에 의존하지 않는다. 조작감 수치(`VMAX`, `DR0`, `DR1`, `TIER_T`)도 여기.
- `src/view/` 재질, 카트, 도로, 우주, 입자, 화면 효과.
- `src/audio.ts` 음악과 효과음. `src/main.ts` 게임 흐름, 카메라, 이벤트 연출.
- `?auto`를 주소에 붙이면 내 카트도 AI가 운전한다(구경·점검용).

## 사용한 에셋

- 3D 모델: Quaternius, Ultimate Space Kit (CC0), poly.pizza에서 받음. 카트·트랙·섬은 직접 제작
- 효과음 3개: Kenney, Starter Kit Racing (CC0). 음악과 나머지 소리는 코드로 합성
- 글꼴: Jua (SIL OFL)
