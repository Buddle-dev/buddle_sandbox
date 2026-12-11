import 'server-only';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { commentsConfig } from './config';
import { type CommentsDb, DbError, type MutateResult, type Row } from './service';

/** supabase-js 로 CommentsDb 를 구현한다. 테이블은 직접 못 읽고(권한 없음) 뷰 · RPC 만 쓴다 */
export function supabaseCommentsDb(client: SupabaseClient): CommentsDb {
  const rpc = async <T>(fn: string, args: Record<string, unknown>): Promise<T> => {
    const { data, error } = await client.rpc(fn, args);
    if (error) throw new DbError(error.message);
    return data as T;
  };
  return {
    async list(postSlug) {
      const { data, error } = await client
        .from('comments_public')
        .select('*')
        .eq('post_slug', postSlug)
        .order('created_at', { ascending: true })
        .limit(500);
      if (error) throw new DbError(error.message);
      return (data ?? []) as Row[];
    },
    create: (a) =>
      rpc<Row>('create_comment', {
        p_post_slug: a.postSlug,
        p_parent_id: a.parentId,
        p_nickname: a.nickname,
        p_password: a.password,
        p_body: a.body,
        p_ip_hash: a.ipHash,
        p_is_author: a.isAuthor,
      }),
    update: (a) => rpc<MutateResult>('update_comment', { p_id: a.id, p_password: a.password, p_body: a.body, p_ip_hash: a.ipHash }),
    remove: (a) => rpc<MutateResult>('delete_comment', { p_id: a.id, p_password: a.password, p_ip_hash: a.ipHash }),
  };
}

let cached: { key: string; client: SupabaseClient } | null = null;

/** env 가 없으면 null — 댓글 꺼짐 */
export function serverSupabase(): SupabaseClient | null {
  const cfg = commentsConfig();
  if (!cfg) return null;
  const key = `${cfg.url}|${cfg.secretKey}`;
  if (cached?.key !== key) {
    cached = {
      key,
      client: createClient(cfg.url, cfg.secretKey, { auth: { persistSession: false, autoRefreshToken: false } }),
    };
  }
  return cached.client;
}
