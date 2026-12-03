import { commentsConfig } from './config';

describe('commentsConfig', () => {
  const full = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_x', COMMENT_IP_SALT: 'a'.repeat(16) };

  it('is on only when url, secret key and a 16+ char salt are all set', () => {
    expect(commentsConfig(full)).toEqual({ url: full.SUPABASE_URL, secretKey: 'sb_secret_x', ipSalt: 'a'.repeat(16) });
    expect(commentsConfig({})).toBeNull();
    expect(commentsConfig({ ...full, SUPABASE_SECRET_KEY: ' ' })).toBeNull();
    expect(commentsConfig({ ...full, COMMENT_IP_SALT: 'short' })).toBeNull();
    expect(commentsConfig({ ...full, SUPABASE_URL: 'x.supabase.co' })).toBeNull();
  });
});
