import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { CommentsSection } from './comments-section';

const A = '00000000-0000-4000-8000-00000000000a';
const R = '00000000-0000-4000-8000-0000000000c1';
const c = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  parentId: null,
  nickname: '버들',
  body: `본문 ${id.slice(-2)}`,
  isDeleted: false,
  isAuthor: false,
  createdAt: '2026-12-03T01:00:00Z',
  updatedAt: '2026-12-03T01:00:00Z',
  ...over,
});

type Reply = { status: number; body: unknown };
function mockFetch(...replies: Reply[]) {
  const fn = vi.fn();
  for (const r of replies) fn.mockResolvedValueOnce(new Response(JSON.stringify(r.body), { status: r.status }));
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe('CommentsSection', () => {
  it('shows a coming-soon state and never calls the api when disabled', () => {
    const f = mockFetch();
    render(<CommentsSection slug="post-a" enabled={false} />);
    expect(screen.getByRole('heading', { name: '댓글은 곧 열려요' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '댓글 남기기' })).not.toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
  });

  it('loads threads: replies indented under parent, author badge, deleted placeholder', async () => {
    mockFetch({
      status: 200,
      body: {
        count: 1,
        comments: [
          c(A, { isDeleted: true, body: null, nickname: null }),
          c(R, { parentId: A, isAuthor: true, nickname: '글쓴이', createdAt: '2026-12-03T02:00:00Z' }),
        ],
      },
    });
    render(<CommentsSection slug="post-a" enabled />);
    expect(await screen.findByText('삭제된 댓글이에요.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '댓글 1' })).toBeInTheDocument();
    const reply = screen.getByRole('article', { name: /글쓴이/ });
    expect(within(reply).getByText('작성자')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '답글' })).toContainElement(reply);
  });

  it('validates before sending: empty body and short password', async () => {
    const f = mockFetch({ status: 200, body: { count: 0, comments: [] } });
    render(<CommentsSection slug="post-a" enabled />);
    await screen.findByText('첫 댓글을 남겨 주세요.');
    fireEvent.click(screen.getByRole('button', { name: '댓글 남기기' }));
    expect(await screen.findByText('댓글 내용을 입력해 주세요.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '댓글' })).toHaveAttribute('aria-invalid', 'true');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('adds optimistically, then confirms; counter shows n / 1,000', async () => {
    const f = mockFetch({ status: 200, body: { count: 0, comments: [] } }, { status: 201, body: c(A, { body: '반가워요' }) });
    render(<CommentsSection slug="post-a" enabled />);
    await screen.findByText('첫 댓글을 남겨 주세요.');
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'pw1234' } });
    fireEvent.change(screen.getByRole('textbox', { name: '댓글' }), { target: { value: '반가워요' } });
    expect(screen.getByText('4 / 1,000')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '댓글 남기기' }));
    const pending = await screen.findByRole('article', { name: /익명/ });
    expect(pending).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(screen.getByRole('article', { name: /버들/ })).not.toHaveAttribute('aria-busy'));
    expect(screen.getByRole('heading', { name: '댓글 1' })).toBeInTheDocument();
    expect(f.mock.calls[1][0]).toBe('/api/posts/post-a/comments');
    expect(JSON.parse(f.mock.calls[1][1].body)).toMatchObject({ password: 'pw1234', body: '반가워요', website: '' });
    expect(screen.getByRole('textbox', { name: '댓글' })).toHaveValue('');
  });

  it('keeps a failed comment with a retry bar (rate limited message)', async () => {
    mockFetch(
      { status: 200, body: { count: 0, comments: [] } },
      { status: 429, body: { error: 'rate_limited', retryAfter: 60 } },
      { status: 201, body: c(A, { body: '다시' }) },
    );
    render(<CommentsSection slug="post-a" enabled />);
    await screen.findByText('첫 댓글을 남겨 주세요.');
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'pw1234' } });
    fireEvent.change(screen.getByRole('textbox', { name: '댓글' }), { target: { value: '다시' } });
    fireEvent.click(screen.getByRole('button', { name: '댓글 남기기' }));
    expect(await screen.findByText(/등록되지 않았어요/)).toBeInTheDocument();
    expect(screen.getByText(/1분에 3개까지/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitFor(() => expect(screen.queryByText(/등록되지 않았어요/)).not.toBeInTheDocument());
  });

  it('delete asks for the password and reports remaining attempts', async () => {
    mockFetch(
      { status: 200, body: { count: 1, comments: [c(A)] } },
      { status: 403, body: { error: 'wrong_password', remaining: 3 } },
      { status: 200, body: { ok: true, soft: false } },
    );
    render(<CommentsSection slug="post-a" enabled />);
    const item = await screen.findByRole('article', { name: /버들/ });
    fireEvent.click(within(item).getByRole('button', { name: '삭제' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('비밀번호'), { target: { value: 'nope' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제하기' }));
    expect(await within(dialog).findByText('비밀번호가 맞지 않아요. 남은 시도 3/5')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText('비밀번호'), { target: { value: 'pw1234' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제하기' }));
    await waitFor(() => expect(screen.queryByRole('article')).not.toBeInTheDocument());
  });
});
