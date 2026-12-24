import { LANDING } from '../landing/content/landing';

/**
 * 오류 화면 문구 — 404(app/not-found) · 500(app/error · app/global-error).
 *
 * 404 문구는 하나다. /games · /write · /login 은 존재를 숨기려고 일부러 404 를 내므로,
 * 「권한이 없어요」 같은 다른 문장을 보여 주면 그 주소에 뭔가 있다고 알려 주게 된다.
 */
export const STATUS_COPY = {
  notFound: {
    code: '404',
    title: '어라, 여긴 없는 페이지예요',
    description: '주소가 잘못됐거나, 지금은 열 수 없는 페이지예요.',
    image: '/status/compass.webp',
    blog: '블로그 보기',
  },
  error: {
    code: '500',
    title: '페이지에 오류가 있어 해결 중이에요',
    description: '필요한 문의사항은 아래로 연락해 주세요.',
    image: '/status/construction.webp',
    mail: '메일로 문의하기',
    mailSubject: '[Buddle] 페이지 오류 문의',
    retry: '다시 시도',
  },
  home: '처음으로',
} as const;

/** 문의 메일 — 제목과 오류 코드(있을 때)를 채워 연다. URLSearchParams 는 공백을 + 로 바꿔 메일 앱에 그대로 보이므로 쓰지 않는다 */
export function errorMailto(digest?: string): string {
  const query = [`subject=${encodeURIComponent(STATUS_COPY.error.mailSubject)}`];
  if (digest) query.push(`body=${encodeURIComponent(`\n\n---\n오류 코드: ${digest}`)}`);
  return `mailto:${LANDING.contact.email}?${query.join('&')}`;
}
