'use client';

import { Button } from '@sandbox/ui';
import { toast } from '@sandbox/ui/components/toast';

import { copyText } from '../shell/clipboard';
import type { ShareLink } from './links';

/** 게임 목록 — 주소 복사 · 열기. 주소는 서버가 계산해 넘긴다(비밀값은 여기 오지 않는다) */
export function GameList({ links }: { links: ShareLink[] }) {
  const copy = async (link: ShareLink) => {
    if (await copyText(link.url)) toast(`「${link.title}」 주소를 복사했어요.`);
    else toast('복사하지 못했어요. 주소를 직접 선택해 복사해 주세요.');
  };

  return (
    <ul className="flex flex-col border-t border-border-default">
      {links.map((link) => (
        <li key={link.slug} className="flex flex-col gap-3 border-b border-border-default py-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-h3 font-semibold text-fg-default">{link.title}</h2>
            <span className="font-mono text-caption text-fg-muted">
              {link.slug} · rev {link.rev}
            </span>
          </div>
          <p className="max-w-content text-body text-fg-body">{link.summary}</p>
          <p data-selectable className="select-text break-all font-mono text-label text-fg-muted">
            {link.url}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => copy(link)}>
              주소 복사
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a href={link.url} target="_blank" rel="noreferrer">
                새 탭에서 열기
              </a>
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
