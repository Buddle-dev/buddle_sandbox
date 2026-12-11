import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';

import { Badge } from '@sandbox/ui/components/badge';

import { CommentsSection } from '../../../src/blog/comments/comments-section';
import { commentsConfig } from '../../../src/blog/comments/config';
import { formatDate } from '../../../src/blog/format';
import { adjacent, posts } from '../../../src/blog/posts';
import { renderMarkdown } from '../../../src/blog/render';
import { Toc } from '../../../src/blog/toc';
import { blogPostingLd, breadcrumbLd, graph, personLd } from '../../../src/seo/json-ld';
import { JsonLd } from '../../../src/seo/json-ld-script';
import { pageMetadata } from '../../../src/seo/metadata';
import { SITE, postModified, postPath } from '../../../src/seo/site';

type Props = { params: Promise<{ slug: string }> };

/** 목록에 없는 슬러그는 빌드 산출물이 없다 → 404 */
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await posts.list()).map((p) => ({ slug: p.slug }));
}

/** 한글 슬러그는 환경에 따라 인코딩된 채로 들어온다 */
const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await posts.get(decode((await params).slug));
  if (!post) return {};
  return pageMetadata({
    title: post.title,
    description: post.excerpt,
    path: postPath(post.slug),
    image: post.thumbnail,
    type: 'article',
    article: { publishedTime: post.date, modifiedTime: postModified(post), tags: post.tags, section: post.category },
  });
}

export default async function PostPage({ params }: Props) {
  const slug = decode((await params).slug);
  const post = await posts.get(slug);
  if (!post) notFound();
  const { content, toc } = await renderMarkdown(post.body);
  const { newer, older } = adjacent(await posts.list(), slug);

  return (
    <div className="mx-auto grid w-full max-w-landing gap-x-12 px-4 pt-10 pb-24 medium:px-8 medium:pt-14 expanded:grid-cols-[minmax(0,1fr)_220px]">
      <JsonLd
        data={graph(
          blogPostingLd(post),
          personLd(),
          breadcrumbLd([
            { name: '홈', path: '/' },
            { name: '블로그', path: '/blog' },
            { name: post.title, path: postPath(post.slug) },
          ]),
        )}
      />
      <article className="flex min-w-0 flex-col gap-8">
        <header className="flex max-w-content flex-col gap-5">
          <Link
            href="/blog"
            className="focus-ring flex w-fit items-center gap-1 rounded-sm text-label text-fg-muted underline-offset-4 hover-fine:text-fg-default hover-fine:underline"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            블로그
          </Link>
          <p className="flex flex-wrap items-center gap-x-2 font-mono text-caption tabular-nums text-fg-muted">
            <Link href="/" rel="author" className="focus-ring rounded-sm underline-offset-4 hover-fine:text-fg-default hover-fine:underline">
              {SITE.author}
            </Link>
            <span aria-hidden="true">·</span>
            <time dateTime={post.date}>{formatDate(post.date)}</time>
            <span aria-hidden="true">·</span>
            <span>{post.category}</span>
            {post.series && (
              <>
                <span aria-hidden="true">·</span>
                <span>{post.series}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{post.readingMinutes}분 읽기</span>
          </p>
          <h1 data-selectable className="text-h1 text-fg-default">
            {post.title}
          </h1>
          {post.tags.length > 0 && (
            <ul aria-label="태그" className="flex flex-wrap gap-2">
              {post.tags.map((t) => (
                <li key={t} className="list-none">
                  <Badge asChild variant="outline">
                    <Link href={`/blog?tag=${encodeURIComponent(t)}`}>{t}</Link>
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </header>

        <div data-selectable className="blog-prose max-w-content">
          {content}
        </div>

        <footer className="flex max-w-content flex-col gap-8 border-t border-border-default pt-8">
          {post.sourceUrl && (
            <p className="text-body-sm text-fg-muted">
              {formatDate(post.date)} velog 에 처음 쓴 글이에요.{' '}
              <a
                href={post.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex items-center gap-0.5 rounded-sm text-fg-link underline-offset-4 hover-fine:underline"
              >
                velog 원문
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </a>
            </p>
          )}
          <nav aria-label="이전 · 다음 글" className="grid gap-4 medium:grid-cols-2">
            {older ? <Neighbour label="이전 글" title={older.title} slug={older.slug} /> : <span />}
            {newer && <Neighbour label="다음 글" title={newer.title} slug={newer.slug} alignEnd />}
          </nav>
        </footer>
        {/* 정적 페이지라 env 는 빌드 때 읽는다 — Supabase env 를 넣은 뒤 재배포하면 켜진다 */}
        <CommentsSection slug={post.slug} enabled={commentsConfig() !== null} />
      </article>

      {toc.length > 1 && (
        <aside className="hidden expanded:block">
          <Toc items={toc} />
        </aside>
      )}
    </div>
  );
}

function Neighbour({ label, title, slug, alignEnd }: { label: string; title: string; slug: string; alignEnd?: boolean }) {
  return (
    <Link
      href={`/blog/${slug}`}
      className={`focus-ring group flex flex-col gap-1 rounded-md border border-border-default p-4 transition-colors duration-[var(--bs-motion-control)] ease-bs hover-fine:border-border-strong ${alignEnd ? 'medium:items-end medium:text-right' : ''}`}
    >
      <span className="text-caption text-fg-muted">{label}</span>
      <span className="line-clamp-2 text-body font-semibold text-fg-default group-hover-fine:underline underline-offset-4">{title}</span>
    </Link>
  );
}
