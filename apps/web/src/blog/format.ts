/** ISO 시각 → 서울 기준 'YYYY.MM.DD' (빌드 서버가 UTC 여도 날짜가 하루 밀리지 않게) */
export function formatDate(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  return parts.replaceAll('-', '.');
}

export const yearOf = (iso: string) => formatDate(iso).slice(0, 4);
