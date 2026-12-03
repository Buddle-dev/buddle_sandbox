/** 글 템플릿 — 속성 패널의 「템플릿」과 슬래시 메뉴 「회고 템플릿」이 같은 목록을 쓴다. 본문은 마크다운 */
export const TEMPLATES = [
  { id: 'kpt', label: '회고 · KPT', markdown: '## Keep\n\n- \n\n## Problem\n\n- \n\n## Try\n\n- ' },
  { id: 'trouble', label: '트러블슈팅', markdown: '## 문제\n\n## 원인\n\n## 해결\n\n## 배운 점' },
  { id: 'til', label: 'TIL', markdown: '## 오늘 배운 것\n\n## 참고' },
] as const;
export type TemplateId = (typeof TEMPLATES)[number]['id'];
