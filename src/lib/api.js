// Chamadas às funções /api com o token do Supabase.
// - Sempre pega o token atual da sessão (o supabase-js já renova quando precisa).
// - Se o servidor responder 401, renova a sessão e tenta mais uma vez.
// - Se nem a renovação funcionar, a sessão acabou de verdade: sai da conta.

import { supabase } from './supabase.js';

export const SESSION_EXPIRED_MESSAGE = 'Sua sessão expirou. Entre novamente para continuar.';

async function currentToken() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || null;
}

async function refreshedToken() {
  const { data, error } = await supabase.auth.refreshSession();
  if (error) return null;
  return data?.session?.access_token || null;
}

async function send(endpoint, { method, body, signal }, token) {
  const response = await fetch(endpoint, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  let json = null;
  try { json = await response.json(); } catch {}
  return { response, json };
}

/** Faz a chamada e devolve `json.data`. Lança Error com `.status` em caso de falha. */
export async function apiRequest(endpoint, { method = 'POST', body, signal } = {}) {
  let token = await currentToken();
  if (!token) token = await refreshedToken();
  if (!token) {
    const error = new Error(SESSION_EXPIRED_MESSAGE);
    error.status = 401;
    throw error;
  }

  let { response, json } = await send(endpoint, { method, body, signal }, token);

  if (response.status === 401) {
    const fresh = await refreshedToken();
    if (fresh) ({ response, json } = await send(endpoint, { method, body, signal }, fresh));
    if (response.status === 401) {
      // Sessão revogada (ex.: senha trocada em outro aparelho). Volta para o login.
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      const error = new Error(SESSION_EXPIRED_MESSAGE);
      error.status = 401;
      throw error;
    }
  }

  if (!response.ok || !json?.ok) {
    const error = new Error(json?.error || `HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return json.data;
}
