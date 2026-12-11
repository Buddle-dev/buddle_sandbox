-- 블로그 익명 댓글 (docs/handoff/blog-calendar/DATA.md · STATES.md, architecture.md §1.5)
--
-- 경계: 브라우저는 Supabase 를 직접 부르지 않는다. Next Route Handler(service_role)만
-- RPC 와 공개 뷰를 쓴다. 그래서 anon · authenticated 에는 아무 권한도 주지 않는다.
-- 글은 아직 저장소의 .md(SSG)라 댓글은 글 slug 로 묶는다. 글을 DB 로 옮길 때 post_id FK 로 바꾼다.

create extension if not exists pgcrypto with schema extensions;

create table public.comments (
  id            uuid primary key default gen_random_uuid(),
  post_slug     text not null check (char_length(post_slug) between 1 and 200),
  parent_id     uuid references public.comments (id) on delete cascade,
  nickname      text check (nickname is null or char_length(nickname) between 1 and 20),
  password_hash text not null,
  body          text,
  is_deleted    boolean not null default false,
  is_author     boolean not null default false,
  ip_hash       text not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- 지운 댓글만 본문이 비어 있을 수 있다
  constraint comments_body_check check (is_deleted or char_length(body) between 1 and 1000)
);

create index comments_post_idx on public.comments (post_slug, created_at);
create index comments_parent_idx on public.comments (parent_id);
create index comments_ip_recent_idx on public.comments (ip_hash, created_at desc);

-- 수정 · 삭제 비밀번호 실패 기록 (ip 단위 5회 → 10분 잠금)
create table public.comment_attempts (
  ip_hash    text not null,
  comment_id uuid not null,
  failed_at  timestamptz not null default now()
);
create index comment_attempts_ip_idx on public.comment_attempts (ip_hash, failed_at desc);
-- ip 를 바꿔 가며(IPv6 등) 한 댓글을 두드리는 경우도 막는다
create index comment_attempts_comment_idx on public.comment_attempts (comment_id, failed_at desc);

alter table public.comments enable row level security;
alter table public.comment_attempts enable row level security;
-- 정책을 하나도 만들지 않는다 = RLS 로 전부 거부. 서버도 테이블이 아니라 뷰 · RPC 만 쓴다.
revoke all on public.comments, public.comment_attempts from public, anon, authenticated, service_role;

-- 공개 뷰: 비밀번호 해시 · ip 해시를 빼고, 지운 댓글은 본문을 null 로
create view public.comments_public
with (security_invoker = false) as
select
  id, post_slug, parent_id,
  case when is_deleted then null else nickname end as nickname,
  case when is_deleted then null else body end as body,
  is_deleted, is_author, created_at, updated_at
from public.comments;

create view public.comment_counts
with (security_invoker = false) as
select post_slug, count(*) filter (where not is_deleted) as count
from public.comments
group by post_slug;

-- service_role 에서도 회수한 뒤 select 만 준다. 기본 권한(arwd…)이 남아 있으면 뷰를 통해 원본을 고칠 수 있다(자동 갱신 뷰)
revoke all on public.comments_public, public.comment_counts from public, anon, authenticated, service_role;
grant select on public.comments_public, public.comment_counts to service_role;

-- ─── 내부 도우미 ───────────────────────────────────────────────

create function public._comment_json(c public.comments) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'post_slug', c.post_slug, 'parent_id', c.parent_id,
    'nickname', case when c.is_deleted then null else c.nickname end,
    'body', case when c.is_deleted then null else c.body end,
    'is_deleted', c.is_deleted, 'is_author', c.is_author,
    'created_at', c.created_at, 'updated_at', c.updated_at)
$$;

-- 같은 ip 해시의 요청을 트랜잭션 끝까지 한 줄로 세운다. 이게 없으면 「센 다음 쓰기」 사이에
-- 동시 요청이 끼어들어 1분 3개 · 5회 잠금을 넘는다(READ COMMITTED, qa 실측 10/10 통과)
create function public._comment_ip_lock(p_ip_hash text) returns void
language sql set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('comments:ip:' || p_ip_hash, 0))
$$;

-- 잠금 확인 + 비밀번호 대조. 틀리면 실패를 기록한다(예외를 던지지 않아야 기록이 남는다).
-- 반환: null = 통과, 아니면 상태 jsonb
create function public._comment_check(p_row public.comments, p_password text, p_ip_hash text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  fails int;
  oldest timestamptz;
  comment_fails int;
  comment_oldest timestamptz;
begin
  delete from public.comment_attempts where failed_at < now() - interval '1 day';

  select count(*), min(failed_at) into fails, oldest
  from public.comment_attempts
  where ip_hash = p_ip_hash and failed_at > now() - interval '10 minutes';

  select count(*), min(failed_at) into comment_fails, comment_oldest
  from public.comment_attempts
  where comment_id = p_row.id and failed_at > now() - interval '10 minutes';

  if fails >= 5 then
    return jsonb_build_object('status', 'locked',
      'retry_after', ceil(extract(epoch from (oldest + interval '10 minutes' - now())))::int);
  end if;
  if comment_fails >= 10 then
    return jsonb_build_object('status', 'locked',
      'retry_after', ceil(extract(epoch from (comment_oldest + interval '10 minutes' - now())))::int);
  end if;

  if p_row.password_hash <> extensions.crypt(coalesce(p_password, ''), p_row.password_hash) then
    insert into public.comment_attempts (ip_hash, comment_id) values (p_ip_hash, p_row.id);
    -- ip 기준(5회)과 댓글 기준(10회) 중 먼저 닿는 쪽을 알려 준다
    return jsonb_build_object('status', 'wrong_password', 'remaining', greatest(0, least(4 - fails, 9 - comment_fails)));
  end if;

  return null;
end $$;

-- ─── RPC ──────────────────────────────────────────────────────

-- 작성. 검증 · 레이트리밋 위반은 예외(남길 상태가 없다). 반환: 공개 형태의 댓글
create function public.create_comment(
  p_post_slug text, p_parent_id uuid, p_nickname text, p_password text,
  p_body text, p_ip_hash text, p_is_author boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  body_trim text := btrim(coalesce(p_body, ''), E' \t\r\n');
  nick text := nullif(btrim(coalesce(p_nickname, ''), E' \t\r\n'), '');
  parent public.comments;
  row public.comments;
begin
  perform public._comment_ip_lock(p_ip_hash);

  if char_length(body_trim) not between 1 and 1000 then
    raise exception 'invalid_body' using errcode = '22023';
  end if;
  -- bcrypt 는 앞 72바이트만 본다 — 글자 수가 아니라 바이트로 자른다(한글 24자)
  if p_password is null or char_length(p_password) < 4 or octet_length(p_password) > 72 then
    raise exception 'invalid_password' using errcode = '22023';
  end if;
  if nick is not null and char_length(nick) > 20 then
    raise exception 'invalid_nickname' using errcode = '22023';
  end if;

  if (select count(*) from public.comments
      where ip_hash = p_ip_hash and created_at > now() - interval '1 minute') >= 3 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  if p_parent_id is not null then
    -- 부모 행을 잠가 동시 삭제와 엇갈리지 않게
    select * into parent from public.comments where id = p_parent_id for update;
    -- 답글은 한 단계만, 같은 글에만, 지운 댓글에는 못 단다
    if parent.id is null or parent.parent_id is not null or parent.post_slug <> p_post_slug or parent.is_deleted then
      raise exception 'invalid_parent' using errcode = '22023';
    end if;
  end if;

  insert into public.comments (post_slug, parent_id, nickname, password_hash, body, ip_hash, is_author)
  values (p_post_slug, p_parent_id, nick, extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
          body_trim, p_ip_hash, coalesce(p_is_author, false))
  returning * into row;

  return public._comment_json(row);
end $$;

-- 수정. 반환: {status: ok, comment} | {status: wrong_password, remaining} | {status: locked, retry_after} | {status: not_found}
create function public.update_comment(p_id uuid, p_password text, p_body text, p_ip_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  row public.comments;
  body_trim text := btrim(coalesce(p_body, ''), E' \t\r\n');
  verdict jsonb;
begin
  perform public._comment_ip_lock(p_ip_hash);
  select * into row from public.comments where id = p_id and not is_deleted for update;
  if row.id is null then return jsonb_build_object('status', 'not_found'); end if;

  verdict := public._comment_check(row, p_password, p_ip_hash);
  if verdict is not null then return verdict; end if;

  if char_length(body_trim) not between 1 and 1000 then
    return jsonb_build_object('status', 'invalid_body');
  end if;

  update public.comments set body = body_trim, updated_at = now() where id = p_id returning * into row;
  return jsonb_build_object('status', 'ok', 'comment', public._comment_json(row));
end $$;

-- 삭제. 답글이 있으면 본문만 지우고 자리를 남긴다. 마지막 답글이 지워지면 비어 있는 부모도 정리한다.
create function public.delete_comment(p_id uuid, p_password text, p_ip_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  row public.comments;
  verdict jsonb;
begin
  perform public._comment_ip_lock(p_ip_hash);
  select * into row from public.comments where id = p_id and not is_deleted for update;
  if row.id is null then return jsonb_build_object('status', 'not_found'); end if;

  verdict := public._comment_check(row, p_password, p_ip_hash);
  if verdict is not null then return verdict; end if;

  -- 형제 답글 두 개가 동시에 지워질 때 부모 정리가 엇갈리지 않게 부모를 먼저 잠근다
  if row.parent_id is not null then
    perform 1 from public.comments where id = row.parent_id for update;
  end if;

  if exists (select 1 from public.comments where parent_id = p_id) then
    update public.comments set is_deleted = true, body = null, updated_at = now() where id = p_id;
    return jsonb_build_object('status', 'ok', 'soft', true);
  end if;

  delete from public.comments where id = p_id;
  if row.parent_id is not null then
    delete from public.comments p
    where p.id = row.parent_id and p.is_deleted
      and not exists (select 1 from public.comments c where c.parent_id = p.id);
  end if;
  return jsonb_build_object('status', 'ok', 'soft', false);
end $$;

-- 휴면 방지 cron 이 부르는 가벼운 조회
create function public.health() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;

revoke all on function
  public._comment_json(public.comments), public._comment_check(public.comments, text, text), public._comment_ip_lock(text)
from public, anon, authenticated, service_role;

revoke all on function
  public.create_comment(text, uuid, text, text, text, text, boolean),
  public.update_comment(uuid, text, text, text), public.delete_comment(uuid, text, text), public.health()
from public, anon, authenticated;

grant execute on function
  public.create_comment(text, uuid, text, text, text, text, boolean),
  public.update_comment(uuid, text, text, text), public.delete_comment(uuid, text, text), public.health()
to service_role;
