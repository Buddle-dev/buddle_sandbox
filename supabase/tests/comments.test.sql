-- 댓글 RPC · 권한 테스트 (pgTAP). 실행: npx supabase test db
begin;
select plan(31);

-- 격리: 로컬 DB 에 개발 중 남긴 댓글이 있어도 결과가 같도록 트랜잭션 안에서 비운다(끝에서 롤백)
delete from public.comment_attempts;
delete from public.comments;

-- 0. 외부(anon · authenticated)는 테이블도 RPC 도 직접 못 쓴다 — 쓰기는 서버(service_role)만
select ok(not has_table_privilege('anon', 'public.comments', 'select'), 'anon cannot read comments table');
select ok(not has_table_privilege('authenticated', 'public.comments', 'select'), 'authenticated cannot read comments table');
select ok(not has_function_privilege('anon', 'public.create_comment(text,uuid,text,text,text,text,boolean)', 'execute'), 'anon cannot call create_comment');
select ok(has_function_privilege('service_role', 'public.create_comment(text,uuid,text,text,text,text,boolean)', 'execute'), 'service_role can call create_comment');
select ok(not has_table_privilege('service_role', 'public.comments', 'select'), 'even service_role reads only through the public view');
-- 자동 갱신 뷰라 쓰기 권한이 남아 있으면 RPC 규칙을 건너뛰고 원본을 고칠 수 있다
select ok(not has_table_privilege('service_role', 'public.comments_public', 'update'), 'service_role cannot update through the view');
select ok(not has_table_privilege('service_role', 'public.comments_public', 'delete'), 'service_role cannot delete through the view');
select ok(not has_table_privilege('service_role', 'public.comments_public', 'insert'), 'service_role cannot insert through the view');
select ok(not has_function_privilege('service_role', 'public._comment_check(public.comments,text,text)', 'execute'), 'internal helpers are not exposed');

set local role service_role;

-- 1. 작성: 비밀번호는 해시로만 남는다
select lives_ok($$ select public.create_comment('post-a', null, '버들', 'pw1234', '첫 댓글', 'ip-1', false) $$, 'create a comment');
select is((select count(*)::int from public.comments_public where post_slug = 'post-a'), 1, 'visible through the view');
select hasnt_column('public', 'comments_public', 'password_hash', 'view does not expose the password hash');
select hasnt_column('public', 'comments_public', 'ip_hash', 'view does not expose the ip hash');

-- 2. 검증: 빈 본문 · 1,000자 초과 · 짧은 비밀번호
select throws_like($$ select public.create_comment('post-a', null, null, 'pw1234', '   ', 'ip-2', false) $$, '%invalid_body%', 'blank body rejected');
select throws_like($$ select public.create_comment('post-a', null, null, 'pw1234', repeat('가', 1001), 'ip-2', false) $$, '%invalid_body%', 'body over 1000 chars rejected');
select throws_like($$ select public.create_comment('post-a', null, null, '12', '본문', 'ip-2', false) $$, '%invalid_password%', 'password under 4 chars rejected');
select throws_like($$ select public.create_comment('post-a', null, null, repeat('가', 25), '본문', 'ip-2', false) $$, '%invalid_password%', 'password over 72 bytes rejected (bcrypt limit)');

-- 3. 1분 3개 제한 (ip-1 은 이미 1개)
select public.create_comment('post-a', null, null, 'pw1234', '둘째', 'ip-1', false);
select public.create_comment('post-a', null, null, 'pw1234', '셋째', 'ip-1', false);
select throws_like($$ select public.create_comment('post-a', null, null, 'pw1234', '넷째', 'ip-1', false) $$, '%rate_limited%', '4th comment within a minute is rate limited');

-- 4. 답글: 한 단계만, 같은 글에만
select public.create_comment('post-a', (select id from public.comments_public where body = '첫 댓글'), null, 'pw9999', '답글', 'ip-3', false);
select is((select count(*)::int from public.comments_public where post_slug = 'post-a' and parent_id is not null), 1, 'reply created');
select throws_like($$ select public.create_comment('post-a', (select id from public.comments_public where body = '답글'), null, 'pw9999', '답글의 답글', 'ip-3', false) $$, '%invalid_parent%', 'reply to a reply rejected');
select throws_like($$ select public.create_comment('post-b', (select id from public.comments_public where body = '첫 댓글'), null, 'pw9999', '다른 글', 'ip-3', false) $$, '%invalid_parent%', 'reply across posts rejected');

-- 5. 수정: 비밀번호가 맞아야. 실패 기록이 롤백되지 않도록 예외 대신 상태를 돌려준다
select is((public.update_comment((select id from public.comments_public where body = '둘째'), 'wrong', '고침', 'ip-4'))->>'status', 'wrong_password', 'wrong password -> status wrong_password');
select is((public.update_comment((select id from public.comments_public where body = '둘째'), 'pw1234', '둘째 고침', 'ip-4'))->'comment'->>'body', '둘째 고침', 'correct password updates');
select is((public.update_comment(gen_random_uuid(), 'pw1234', 'x', 'ip-4'))->>'status', 'not_found', 'unknown id -> not_found');

-- 6. 5회 틀리면 10분 잠금 (ip-5) — 맞는 비밀번호도 막힌다
select public.update_comment((select id from public.comments_public where body = '셋째'), 'bad', 'x', 'ip-5') from generate_series(1, 4);
select is((public.update_comment((select id from public.comments_public where body = '셋째'), 'bad', 'x', 'ip-5'))->>'remaining', '0', '5th failure reports 0 remaining');
select is((public.update_comment((select id from public.comments_public where body = '셋째'), 'pw1234', 'x', 'ip-5'))->>'status', 'locked', 'locked after 5 failures even with the right password');

-- 7. 삭제: 답글이 있으면 본문만 지우고 자리 유지, 없으면 행 삭제
select is((public.delete_comment((select id from public.comments_public where body = '첫 댓글'), 'pw1234', 'ip-6'))->>'status', 'ok', 'delete parent with reply');
select is((select body from public.comments_public where post_slug = 'post-a' and is_deleted), null, 'deleted parent keeps its place with null body');
select is((select nickname from public.comments_public where post_slug = 'post-a' and is_deleted), null, 'deleted parent hides its nickname too');
select public.delete_comment((select id from public.comments_public where body = '답글'), 'pw9999', 'ip-6');
select is((select count(*)::int from public.comments_public where post_slug = 'post-a' and is_deleted), 0, 'removing the last reply also clears the soft-deleted parent');
select is((select count from public.comment_counts where post_slug = 'post-a'), 2::bigint, 'comment_counts excludes deleted');

select * from finish();
rollback;
