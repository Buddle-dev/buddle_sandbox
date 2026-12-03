import { editorAccess } from './access';

const base = { nodeEnv: 'production', enabled: 'true', devBypass: undefined, ownerId: 'owner-uuid', sessionUserId: 'owner-uuid' };

describe('editorAccess', () => {
  it('opens only when enabled AND the signed-in user is the owner', () => {
    expect(editorAccess(base)).toBe(true);
    expect(editorAccess({ ...base, enabled: undefined })).toBe(false);
    expect(editorAccess({ ...base, enabled: 'false' })).toBe(false);
    expect(editorAccess({ ...base, sessionUserId: 'someone-else' })).toBe(false);
    expect(editorAccess({ ...base, sessionUserId: null })).toBe(false);
  });

  it('never opens without a configured owner id (empty owner must not match an empty session)', () => {
    expect(editorAccess({ ...base, ownerId: undefined, sessionUserId: undefined })).toBe(false);
    expect(editorAccess({ ...base, ownerId: '', sessionUserId: '' })).toBe(false);
  });

  it('ignores the dev bypass in production', () => {
    expect(editorAccess({ ...base, enabled: undefined, sessionUserId: null, devBypass: '1' })).toBe(false);
  });

  it('dev bypass works only outside production', () => {
    expect(editorAccess({ ...base, nodeEnv: 'development', enabled: undefined, sessionUserId: null, devBypass: '1' })).toBe(true);
    expect(editorAccess({ ...base, nodeEnv: 'test', enabled: undefined, sessionUserId: null, devBypass: '1' })).toBe(true);
    expect(editorAccess({ ...base, nodeEnv: 'development', enabled: undefined, sessionUserId: null, devBypass: 'true' })).toBe(false);
  });
});
