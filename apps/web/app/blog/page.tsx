import type { Metadata } from 'next';

import { BlogIndex } from '../../src/blog/blog-index';
import { posts } from '../../src/blog/posts';

export const metadata: Metadata = {
  title: '블로그',
  description: '프론트엔드 개발 · 트러블슈팅 · 회고 글. 2022년부터 velog 에 쓴 글을 옮겨 왔어요.',
  alternates: { canonical: '/blog' },
};

/**
 * 블로그 목록 — 정적 생성. HTML 에는 전체 목록이 들어가고(크롤러 · JS 없는 환경),
 * 브라우저가 주소(?category&tag&q)를 읽어 거른다. useSearchParams 는 쓰지 않는다 — 정적 라우트에서는 목록 전체가 클라이언트 전용이 된다.
 */
export default async function BlogPage() {
  const list = await posts.list();
  return (
    <div className="mx-auto flex w-full max-w-landing flex-col gap-10 px-4 pt-14 pb-24 medium:px-8 medium:pt-20">
      <header className="flex flex-col gap-4">
        <h1 className="text-h1 text-fg-default medium:text-display">블로그</h1>
        <p className="max-w-content text-body-lg text-fg-body">
          개발하면서 막혔던 것, 배운 것, 돌아본 것을 적어요. 2022년부터 velog 에 쓴 글을 이곳으로 옮겨 왔습니다.
        </p>
      </header>
      <BlogIndex posts={list} />
    </div>
  );
}
