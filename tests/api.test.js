import { describe, it, expect, vi, beforeEach } from 'vitest';

const auth = { token: 'old', refreshed: 'new', refreshFails: false, signedOut: false };
vi.mock('../src/lib/supabase.js', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: auth.token ? { access_token: auth.token } : null } }),
      refreshSession: async () => (auth.refreshFails ? { data: {}, error: { message: 'refresh revoked' } } : { data: { session: { access_token: auth.refreshed } }, error: null }),
      signOut: async () => { auth.signedOut = true; return {}; },
    },
  },
}));

const { apiRequest, SESSION_EXPIRED_MESSAGE } = await import('../src/lib/api.js');

// Servidor falso: só aceita os tokens da lista.
let validTokens = [];
let calls = [];
globalThis.fetch = async (url, options) => {
  const token = options.headers.Authorization.replace('Bearer ', '');
  calls.push(token);
  const ok = validTokens.includes(token);
  return { ok, status: ok ? 200 : 401, json: async () => (ok ? { ok: true, data: { hello: 'mundo' } } : { ok: false, error: 'Sessão inválida' }) };
};

beforeEach(() => { Object.assign(auth, { token: 'old', refreshed: 'new', refreshFails: false, signedOut: false }); calls = []; });

describe('apiRequest', () => {
  it('usa o token da sessão', async () => {
    validTokens = ['old'];
    expect(await apiRequest('/api/x', { body: {} })).toEqual({ hello: 'mundo' });
    expect(calls).toEqual(['old']);
  });

  it('token recusado: renova a sessão e tenta de novo', async () => {
    validTokens = ['new'];
    expect(await apiRequest('/api/x', { body: {} })).toEqual({ hello: 'mundo' });
    expect(calls).toEqual(['old', 'new']);
    expect(auth.signedOut).toBe(false);
  });

  it('sessão revogada: sai da conta com mensagem clara', async () => {
    validTokens = [];
    auth.refreshFails = true;
    await expect(apiRequest('/api/x', { body: {} })).rejects.toThrow(SESSION_EXPIRED_MESSAGE);
    expect(auth.signedOut).toBe(true);
  });

  it('outros erros mostram a mensagem do servidor', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 429, json: async () => ({ ok: false, error: 'Limite diário' }) });
    await expect(apiRequest('/api/x', { body: {} })).rejects.toMatchObject({ message: 'Limite diário', status: 429 });
  });
});
