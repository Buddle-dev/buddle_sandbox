import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ErrorPage from '../../app/error';
import GlobalError from '../../app/global-error';
import NotFound from '../../app/not-found';
import { LANDING } from '../landing/content/landing';
import { STATUS_COPY, errorMailto } from './copy';

const publicDir = join(__dirname, '../../public');
const digestError = () => Object.assign(new Error('비밀 내부 메시지'), { digest: '1234567' });

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('404 — not-found', () => {
  it('구어체 제목이 h1 이고, 숫자 코드는 제목이 아니다', () => {
    render(<NotFound />);
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent('어라, 여긴 없는 페이지예요');
    expect(h1).not.toHaveTextContent('404');
    expect(screen.getByText('404')).toBeInTheDocument();
  });

  it('숨긴 화면(/games · /write · /login)과 없는 주소가 같은 문구 — 존재를 드러내지 않는다', () => {
    const { container } = render(<NotFound />);
    expect(container).toHaveTextContent('주소가 잘못됐거나, 지금은 열 수 없는 페이지예요.');
    expect(container).not.toHaveTextContent(/권한|로그인|소유자|비공개/);
  });

  it('처음으로 · 블로그 보기로 나갈 수 있다', () => {
    render(<NotFound />);
    expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: '블로그 보기' })).toHaveAttribute('href', '/blog');
  });
});

describe('errorMailto', () => {
  const parse = (href: string) => new URL(href);

  it('사이트 공개 주소로, 제목이 채워진 메일을 연다', () => {
    const url = parse(errorMailto());
    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe(LANDING.contact.email);
    expect(url.searchParams.get('subject')).toBe(STATUS_COPY.error.mailSubject);
    expect(url.searchParams.has('body')).toBe(false);
  });

  it('오류 코드가 있으면 본문에 넣는다. 공백은 + 가 아니라 %20 (메일 앱이 + 를 그대로 보여 준다)', () => {
    const href = errorMailto('12 34&x');
    expect(parse(href).searchParams.get('body')).toContain('12 34&x');
    expect(href).not.toContain('+');
  });
});

describe('500 — error', () => {
  it('해결 중이라고 알리고 메일 · 다시 시도 · 처음으로를 준다', () => {
    const retry = vi.fn();
    render(<ErrorPage error={digestError()} retry={retry} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('페이지에 오류가 있어 해결 중이에요');
    expect(screen.getByText('필요한 문의사항은 아래로 연락해 주세요.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '메일로 문의하기' })).toHaveAttribute('href', errorMailto('1234567'));
    expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute('href', '/');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('메일 앱이 없어도 주소를 복사할 수 있게 선택 가능한 글자로 보여 준다', () => {
    render(<ErrorPage error={digestError()} retry={() => undefined} />);
    expect(screen.getByText(LANDING.contact.email).closest('[data-selectable]')).not.toBeNull();
  });

  it('내부 오류 메시지는 보이지 않고 코드만 보인다. Error 가 아닌 값이 던져져도 그린다', () => {
    const { container, rerender } = render(<ErrorPage error={digestError()} retry={() => undefined} />);
    expect(container).not.toHaveTextContent('비밀 내부 메시지');
    expect(container).toHaveTextContent('1234567');
    rerender(<ErrorPage error={null} retry={() => undefined} />);
    expect(screen.getByRole('link', { name: '메일로 문의하기' })).toHaveAttribute('href', errorMailto());
  });
});

describe('global-error', () => {
  it('레이아웃 없이 스스로 문서를 그린다 — html lang · title · 같은 문구', () => {
    const html = renderToStaticMarkup(<GlobalError error={digestError()} retry={() => undefined} />);
    expect(html).toMatch(/^<html[^>]* lang="ko"/);
    expect(html).toContain('<title>');
    expect(html).toContain(STATUS_COPY.error.title);
    expect(html).toContain('mailto:');
  });

  it('저장된 테마를 문서에 다시 적용한다 — 레이아웃의 테마 스크립트가 돌지 않는다', () => {
    localStorage.setItem('bs-theme', 'dark');
    render(<GlobalError error={digestError()} retry={() => undefined} />, { container: document });
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });
});

describe('이미지', () => {
  it('lazy — not-found 는 모든 페이지에 실려서, 아니면 랜딩 · 블로그가 이 그림을 preload 한다', () => {
    const { container } = render(<NotFound />);
    expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy');
  });

  it('파일이 있고, MIT 고지를 함께 배포한다', () => {
    for (const { image } of [STATUS_COPY.notFound, STATUS_COPY.error]) expect(existsSync(join(publicDir, image))).toBe(true);
    expect(readFileSync(join(publicDir, 'status/LICENSE.txt'), 'utf8')).toMatch(/MIT License[\s\S]*Microsoft Corporation/);
  });
});
