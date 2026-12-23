import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { Button } from '@sandbox/ui';

import { authConfig } from '../../src/auth/config';
import { safeNext } from '../../src/auth/safe-next';
import { getSessionUserId, isOwner } from '../../src/auth/session';

export const metadata: Metadata = { title: '로그인', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

/**
 * 소유자 로그인. 방문자에게 보이는 링크는 어디에도 없다 — 주소를 직접 쳐서 들어온다.
 * 로그인이 꺼져 있으면(env 없음) 404.
 */
export default async function LoginPage({ searchParams }: Props) {
  if (!authConfig()) notFound();
  const { next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext);
  if (await isOwner()) redirect(next);
  const signedIn = (await getSessionUserId()) !== null;

  return (
    <div className="mx-auto flex w-full max-w-content flex-col gap-6 px-4 pt-14 pb-24 medium:px-8 medium:pt-20">
      <h1 className="text-h1 text-fg-default">로그인</h1>
      {signedIn ? (
        <>
          <p className="text-body-lg text-fg-body">이 계정으로는 열 수 있는 화면이 없어요. 다른 계정으로 다시 로그인해 주세요.</p>
          <form action="/api/auth/logout" method="post">
            <Button type="submit" variant="outline">
              로그아웃
            </Button>
          </form>
        </>
      ) : (
        <>
          <p className="text-body-lg text-fg-body">사이트를 관리하는 사람만 쓰는 화면이에요.</p>
          {error ? (
            <p role="alert" className="text-body text-danger-default">
              로그인을 끝내지 못했어요. 다시 시도해 주세요.
            </p>
          ) : null}
          <div>
            <Button asChild>
              <a href={`/api/auth/login?next=${encodeURIComponent(next)}`}>Google 계정으로 로그인</a>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
