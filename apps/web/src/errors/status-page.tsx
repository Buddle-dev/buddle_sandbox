type Props = {
  image: string;
  title: string;
  description: string;
  /** 버튼들 */
  actions: React.ReactNode;
  /** 작은 글씨 — 상태 코드 등 */
  footnote: React.ReactNode;
};

/** 오류 화면 공통 배치 — 그림 · 구어체 제목 · 설명 · 버튼 · 작은 코드. 서버/클라이언트 양쪽에서 쓴다(훅 없음). */
export function StatusPage({ image, title, description, actions, footnote }: Props) {
  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-content flex-col items-center justify-center gap-6 px-4 py-14 text-center medium:px-8">
      {/* 장식 — 뜻은 제목이 전한다. 원본 256px.
          lazy 필수: not-found 는 모든 페이지에 실리므로, 빼면 React 가 랜딩 · 블로그 head 에 이 그림의 preload 를 넣는다(실측) */}
      <img src={image} alt="" loading="lazy" width={256} height={256} className="size-36 medium:size-40" draggable={false} />
      <div className="flex flex-col gap-3">
        <h1 className="text-h2 text-fg-default medium:text-h1">{title}</h1>
        <p className="text-body-lg text-fg-body">{description}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">{actions}</div>
      <div className="flex flex-col items-center gap-1 font-mono text-caption text-fg-muted">{footnote}</div>
    </div>
  );
}
