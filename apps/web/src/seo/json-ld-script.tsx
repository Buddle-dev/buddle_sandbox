import { serializeLd } from './json-ld';

/** 서버 컴포넌트에서 JSON-LD 를 싣는다. type 이 데이터 블록이라 실행되지 않는다(CSP 무관) */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeLd(data) }} />;
}
