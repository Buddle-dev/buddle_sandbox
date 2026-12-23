import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { expandSchedule, monthStats } from './month';
import { CALENDAR_COPY, SCHEDULE, SCHEDULE_MONTHS, UNAVAILABLE_DATES } from './schedule';

/**
 * 공개 저장소 · 공개 페이지 — 기업 고객사 실명과 그 단서가 새지 않는다.
 * 실명 · 사업부명 · 사옥 · 교육장 같은 "금지 단어" 목록 자체가 고객사 정보라 저장소에 두지 않는다:
 * 로컬 전용 `leaks.local.json`(gitignore, 문자열 배열)이 있으면 그 단어까지 검사하고, 없으면(CI) 일반 규칙만 본다.
 */
const LOCAL_LEAKS = join(__dirname, 'leaks.local.json');
const PRIVATE_WORDS: string[] = existsSync(LOCAL_LEAKS) ? JSON.parse(readFileSync(LOCAL_LEAKS, 'utf8')) : [];
/** 저장소에 적어도 되는 일반 규칙 — 캘린더 원본 표기 습관([고객사] 접두) · 정산 메모 · 시범 강의 */
const GENERIC_LEAKS = ['[', ']', '시급', '정산', '출근', '시범 강의'];

/** 뭉그러뜨린 공개 표기의 허용 목록 — 새 일정도 이 안에서만 고른다(schedule.ts 문서 주석과 같다) */
const GENERIC_TITLES = ['AI 활용 교육', 'AI 개발 실습 교육', 'AI 데이터 실습 교육'];
const GENERIC_SUMMARIES = [
  '생성형 AI를 업무에 활용해 보는 실습형 교육입니다.',
  'AI 도구로 업무 자동화를 직접 만들어 보는 실습형 교육입니다.',
  'AI 도구로 데이터를 다뤄 보는 실습형 교육입니다.',
];
const BROAD_INDUSTRIES = ['제조', '금융', '건설', '서비스', '공공'];
const GENERIC_TARGETS = ['임원', '관리자', '임직원', '신입사원', '개발자', '학생'];

/** apps/web/CLAUDE.md 규칙 5 — 메인 강사 단독으로 읽히는 표현 금지 */
const FORBIDDEN_ROLE = ['가르칩니다', '강의했습니다', '담당', '출강'];

describe('SCHEDULE (2026-11 ~ 2027-01, 마스킹 · 뭉그러뜨린 공개 데이터)', () => {
  // 화면에 나가는 문자열 필드 + id(번들에 실린다)만 이어 붙인다(JSON 문법의 [ ] 가 섞이지 않게)
  const text = SCHEDULE.map((c) => [c.id, c.title, c.summary, c.industry, c.target, c.org].filter(Boolean).join('\n')).join('\n');

  it('원본 표기 습관([고객사] 접두) · 정산 메모가 없다', () => {
    for (const w of GENERIC_LEAKS) expect(text, w).not.toContain(w);
  });

  it.skipIf(PRIVATE_WORDS.length === 0)('로컬 금지 단어(고객사 실명 · 단서)가 하나도 없다', () => {
    for (const w of PRIVATE_WORDS) expect(text, w).not.toContain(w);
  });

  it('메인 강사 단독으로 읽히는 표현이 없다', () => {
    for (const w of FORBIDDEN_ROLE) expect(text, w).not.toContain(w);
  });

  it('장소는 싣지 않는다(주소 · 사옥으로 고객사가 드러난다)', () => {
    for (const c of SCHEDULE) expect(c).not.toHaveProperty('location');
  });

  it('실명은 학교 · 공공기관만(org), 기업은 업종(industry)으로만', () => {
    const orgs = SCHEDULE.flatMap((c) => (c.org ? [c.org] : []));
    expect(orgs).toEqual(['평택대학교']);
  });

  it('원본 캘린더 41회차(11월 16 · 12월 18 · 1월 7)가 그대로 옮겨졌다 — 강의가 아닌 일정 1건 제외', () => {
    const ev = expandSchedule(SCHEDULE);
    expect(ev).toHaveLength(41);
    expect(monthStats(ev, '2026-11').sessions).toBe(16);
    expect(monthStats(ev, '2026-12').sessions).toBe(18);
    expect(monthStats(ev, '2027-01').sessions).toBe(7);
    expect(SCHEDULE_MONTHS).toEqual(['2026-11', '2026-12', '2027-01', '2027-02', '2027-03']);
  });

  it('2027-01 — 7회차가 날짜 그대로 옮겨졌다', () => {
    const jan = expandSchedule(SCHEDULE).filter((e) => e.date.startsWith('2027-01')).map((e) => e.date);
    expect(jan).toEqual(['2027-01-04', '2027-01-08', '2027-01-11', '2027-01-13', '2027-01-14', '2027-01-19', '2027-01-20']);
  });

  /**
   * 뭉그러뜨리기(2026-12-23 사용자 요청) — "어느 기업의 무슨 교육인지" 추정할 수 없게.
   * 시간 · 도구 · 고유한 과정명 · 내용 세부 · 회사 고유 직급명 · 좁은 업종을 싣지 않는다.
   */
  it('시간을 싣지 않는다(과정 · 회차 모두)', () => {
    for (const c of SCHEDULE) {
      expect(c, c.id).not.toHaveProperty('time');
      for (const s of c.sessions) expect(Object.keys(s), `${c.id} ${s.date}`).toEqual(['date']);
    }
  });

  it('교육명 · 내용은 일반화한 짧은 목록에서만 고른다, 도구는 싣지 않는다', () => {
    for (const c of SCHEDULE) {
      expect(GENERIC_TITLES, c.title).toContain(c.title);
      expect(GENERIC_SUMMARIES, c.summary).toContain(c.summary);
      expect(c, c.id).not.toHaveProperty('tool');
    }
  });

  it('업종은 넓은 분류, 대상은 일반 직급, id 는 내용을 드러내지 않는다', () => {
    for (const c of SCHEDULE) {
      if (c.industry) expect(BROAD_INDUSTRIES, c.industry).toContain(c.industry);
      if (c.target) expect(GENERIC_TARGETS, c.target).toContain(c.target);
      expect(c.id).toMatch(/^course-\d+$/);
    }
  });

  /** 출강 불가 날(2026-12-23 사용자 요청) — 사유 없이 날짜만, 화면은 비활성 + 툴팁 문구 하나 */
  it('출강 불가 날은 날짜만(사유 없음), 정렬 · 중복 없음, 교육 날과 겹치지 않고, 범위 안의 달에 있다', () => {
    expect(UNAVAILABLE_DATES).toEqual([
      '2027-01-29', '2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02', '2027-02-03', '2027-02-19', '2027-03-12',
    ]);
    for (const d of UNAVAILABLE_DATES) expect(typeof d).toBe('string');
    const lecture = new Set(expandSchedule(SCHEDULE).map((e) => e.date));
    for (const d of UNAVAILABLE_DATES) {
      expect(lecture.has(d), d).toBe(false);
      expect(SCHEDULE_MONTHS as readonly string[], d).toContain(d.slice(0, 7));
    }
    expect(CALENDAR_COPY.unavailable).toBe('해당 일에는 외부 일정으로 인해 출강이 불가합니다');
  });
});
