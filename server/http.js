// Utilitários compartilhados pelas funções serverless em /api.
// Autenticação via JWT do Supabase, cota de IA e helpers de resposta.

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

// Limites diários de chamadas à IA (configuráveis na Vercel).
const AI_DAILY_LIMIT = positiveInt(process.env.AI_DAILY_LIMIT, 150);
const AI_DAILY_LIMIT_ANON = positiveInt(process.env.AI_DAILY_LIMIT_ANON, 15);

// Limite por minuto, em memória. Não é compartilhado entre instâncias da Vercel,
// por isso serve só como freio de rajada; a cota real fica no banco (ai_usage).
const BURST_WINDOW_MS = 60_000;
const burstBucket = new Map();

function positiveInt(value, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function send(res, status, body) {
  return res.status(status).json(body);
}

function userClient(token) {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { enabled: false },
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
  });
}

/** Valida o Bearer token. Retorna { user, token, isAnonymous } ou { error, status }. */
export async function authenticate(req) {
  const auth = String(req.headers.authorization || '');
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) return { error: 'Token ausente', status: 401 };
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return { error: 'Servidor sem Supabase configurado', status: 500 };
  const token = match[1].trim();
  const { data, error } = await userClient().auth.getUser(token);
  if (error || !data?.user) {
    console.warn('[auth] token recusado:', error?.status || '', error?.code || '', error?.message || 'sem usuário');
    return { error: 'Sessão inválida', status: 401 };
  }
  return { user: data.user, token, isAnonymous: Boolean(data.user.is_anonymous) };
}

function burstAllowed(key, max) {
  const now = Date.now();
  const entries = (burstBucket.get(key) || []).filter((time) => now - time < BURST_WINDOW_MS);
  if (entries.length >= max) return false;
  entries.push(now);
  burstBucket.set(key, entries);
  // Evita crescimento indefinido do Map em instâncias de longa duração.
  if (burstBucket.size > 5_000) burstBucket.clear();
  return true;
}

/**
 * Consome cota de IA do usuário.
 * Retorna null quando liberado, ou { status, error } quando bloqueado.
 */
export async function consumeAiQuota(auth, { burstKey = 'ai', burstMax = 20, cost = 1 } = {}) {
  const anon = auth.isAnonymous;
  const perMinute = anon ? Math.min(5, burstMax) : burstMax;
  if (!burstAllowed(`${auth.user.id}:${burstKey}`, perMinute)) {
    return { status: 429, error: 'Muitas requisições; tente novamente em alguns segundos.' };
  }

  const limit = anon ? AI_DAILY_LIMIT_ANON : AI_DAILY_LIMIT;
  const { data, error } = await userClient(auth.token).rpc('consume_ai_quota', { p_cost: cost, p_limit: limit });

  if (error) {
    // Migração ainda não aplicada: não derruba o app, só registra.
    if (error.code === 'PGRST202' || error.code === '42883') {
      console.warn('[ai-quota] função consume_ai_quota não encontrada; rode supabase/migrations/20261201_ai_usage.sql');
      return null;
    }
    console.error('[ai-quota] erro ao consumir cota', error.message);
    return null;
  }

  if (data && data.allowed === false) {
    return {
      status: 429,
      error: anon
        ? `Limite diário de IA para contas de visitante atingido (${limit}). Crie uma conta para continuar usando.`
        : `Você atingiu o limite diário de ${limit} usos da IA. Ele renova à meia-noite.`,
    };
  }
  return null;
}

export function extractJson(text) {
  if (!text) return null;
  const value = String(text).trim();
  try { return JSON.parse(value); } catch {}
  const block = value.match(/```(?:json)?\s*([\s\S]+?)\s*```/i);
  if (block) { try { return JSON.parse(block[1]); } catch {} }
  const first = value.indexOf('{');
  const last = value.lastIndexOf('}');
  if (first >= 0 && last > first) {
    try { return JSON.parse(value.slice(first, last + 1)); } catch {}
  }
  return null;
}

/** Converte erro do Gemini em status HTTP + mensagem segura para o cliente. */
export function aiErrorResponse(error, fallbackMessage) {
  const status = error?.code === 'AI_TEMPORARILY_UNAVAILABLE'
    ? 503
    : error?.status === 429
      ? 429
      : error?.status === 500
        ? 500
        : 502;
  return { status, error: error?.publicMessage || fallbackMessage };
}

// Imagens: a Vercel recusa corpos acima de ~4,5 MB, então o limite fica abaixo disso.
export const MAX_IMAGE_BASE64_CHARS = 4_000_000;
const IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Valida { mimeType, data } em base64. Retorna { mimeType, data } ou { error }. */
export function validateImagePart(image) {
  if (!image || typeof image !== 'object') return { error: 'Imagem inválida' };
  let mimeType = String(image.mimeType || '').toLowerCase();
  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';
  if (!IMAGE_MIME.has(mimeType)) return { error: 'Formato de imagem não suportado' };
  const data = String(image.data || '');
  if (!data) return { error: 'Imagem vazia' };
  if (data.length > MAX_IMAGE_BASE64_CHARS) return { error: 'Imagem muito grande', status: 413 };
  if (!/^[A-Za-z0-9+/=]+$/.test(data)) return { error: 'Imagem inválida' };
  return { mimeType, data };
}
