import type { Course } from './month';

/**
 * 공개 교육 일정 — 2026년 11월 ~ 2027년 1월 (Google 캘린더 「lecture schedule」에서 옮김: 11 ~ 12월은 2026-11-27, 2027년 1월은 2026-12-23).
 *
 * 공개 기준 (apps/web/CLAUDE.md 규칙 5 + 2026-12-23 사용자 요청 "어느 기업의 무슨 교육인지 추정할 수 없게")
 * - 날짜만 싣는다. **시간은 싣지 않는다**(시작 · 끝 시각 · 회차별 예외 모두).
 * - 교육명 · 내용은 아래 허용 목록에서만 고른다 — 원본 과정명 · 도구 · 주제 세부(에이전트 종류 · 데이터 분야 등)를 쓰지 않는다.
 *     교육명: 「AI 활용 교육」 · 「AI 개발 실습 교육」 · 「AI 데이터 실습 교육」
 *     내용: GENERIC_SUMMARY 세 문장 중 하나
 * - 기업 고객사: 넓은 업종(제조 · 금융 · 건설 · 서비스 · 공공)과 일반 직급(임원 · 관리자 · 임직원 · 신입사원 · 개발자 · 학생)만.
 *   회사 고유 직급명 · 사업부명 · 프로그램명 금지. 도구(tool) 필드 없음.
 * - 학교 · 지자체 · 공공기관: 실명(org) 가능 — 공공 성격이 애매하면 기업처럼 업종으로.
 * - 장소(주소 · 사옥 · 교육장)와 캘린더 메모(정산 · 출근 시각 등)는 싣지 않는다. 강의가 아닌 일정(시범 강의 · 면접 등)은 뺀다.
 * - id 는 course-N — 내용을 드러내지 않는다(번들에 실린다).
 * 원본 → 공개 표기 매핑은 이 저장소에 두지 않는다(공개 저장소). 고칠 때는 원본 캘린더에서 다시 옮긴다.
 * 테스트(schedule.test.ts)가 이 기준을 허용 목록으로 고정한다.
 *
 * 역할: 멘토링을 제외한 과정은 기술 강사(실습 지도)로 참여 — 화면 상단 안내문이 이 사실을 말한다.
 */
const dates = (...d: string[]) => d.map((date) => ({ date }));

const GENERIC_SUMMARY = {
  use: '생성형 AI를 업무에 활용해 보는 실습형 교육입니다.',
  build: 'AI 도구로 업무 자동화를 직접 만들어 보는 실습형 교육입니다.',
  data: 'AI 도구로 데이터를 다뤄 보는 실습형 교육입니다.',
} as const;

export const SCHEDULE: Course[] = [
  {
    id: 'course-1',
    title: 'AI 활용 교육',
    summary: GENERIC_SUMMARY.use,
    industry: '제조',
    target: '관리자',
    sessions: dates(
      '2026-11-02', '2026-11-04', '2026-11-06', '2026-11-09', '2026-11-11', '2026-11-13',
      '2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25',
      '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09', '2026-12-11', '2026-12-23',
      '2027-01-04', '2027-01-08', '2027-01-11', '2027-01-13',
    ),
  },
  {
    id: 'course-2',
    title: 'AI 활용 교육',
    summary: GENERIC_SUMMARY.use,
    industry: '제조',
    target: '임원',
    sessions: dates('2026-11-03'),
  },
  {
    id: 'course-3',
    title: 'AI 개발 실습 교육',
    summary: GENERIC_SUMMARY.build,
    industry: '건설',
    sessions: dates('2026-11-12', '2026-11-19'),
  },
  {
    id: 'course-4',
    title: 'AI 데이터 실습 교육',
    summary: GENERIC_SUMMARY.data,
    org: '평택대학교',
    sessions: dates('2026-11-26'),
  },
  {
    id: 'course-5',
    title: 'AI 활용 교육',
    summary: GENERIC_SUMMARY.use,
    industry: '제조',
    target: '임직원',
    sessions: dates('2026-11-27'),
  },
  {
    id: 'course-6',
    title: 'AI 개발 실습 교육',
    summary: GENERIC_SUMMARY.build,
    industry: '제조',
    sessions: dates(
      '2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17',
      '2026-12-22', '2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    ),
  },
  {
    id: 'course-7',
    title: 'AI 활용 교육',
    summary: GENERIC_SUMMARY.use,
    industry: '금융',
    target: '신입사원',
    sessions: dates('2027-01-14', '2027-01-19', '2027-01-20'),
  },
];

/** 일정이 있는 달 — 화면의 이전/다음 이동 범위 */
export const SCHEDULE_MONTHS = ['2026-11', '2026-12', '2027-01'] as const;

export const CALENDAR_COPY = {
  title: '교육 일정',
  lead: '기업 · 기관 AI 교육 현장에 참여하는 날짜예요. 고객사와 교육 내용은 넓은 분류로만 적었습니다.',
  roleNote: '멘토링을 제외한 과정은 기술 강사(실습 지도)로 참여합니다.',
  empty: '이 날은 교육 일정이 없어요.',
  contact: '교육 문의',
} as const;
