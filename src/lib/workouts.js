import { supabase } from './supabase.js';
import { EXERCISE_CATALOG } from './exerciseCatalog.js';
import { cacheKey } from './workoutCache.js';

export const WORKOUT_PLAN_DAYS = [
  { id: 'monday', label: 'Segunda' }, { id: 'tuesday', label: 'Terça' }, { id: 'wednesday', label: 'Quarta' },
  { id: 'thursday', label: 'Quinta' }, { id: 'friday', label: 'Sexta' }, { id: 'saturday', label: 'Sábado' }, { id: 'sunday', label: 'Domingo' },
];

export const DEFAULT_EXERCISES = [
  { id: 'chest-fly', name: 'Voador', muscle: 'Peito', equipment: 'Máquina' }, { id: 'incline-press', name: 'Supino inclinado máquina', muscle: 'Peito', equipment: 'Máquina' },
  { id: 'chest-press', name: 'Supino reto máquina', muscle: 'Peito', equipment: 'Máquina' }, { id: 'cable-crossover', name: 'Crossover na polia', muscle: 'Peito', equipment: 'Polia' },
  { id: 'pec-deck', name: 'Peck deck', muscle: 'Peito', equipment: 'Máquina' }, { id: 'lat-pulldown', name: 'Puxada alta', muscle: 'Costas', equipment: 'Polia' },
  { id: 'low-row', name: 'Remada baixa máquina', muscle: 'Costas', equipment: 'Máquina' }, { id: 'tbar-row', name: 'Remada T-Bar máquina', muscle: 'Costas', equipment: 'Máquina' },
  { id: 'high-row', name: 'Remada alta máquina', muscle: 'Costas', equipment: 'Máquina' }, { id: 'pullover-machine', name: 'Pullover máquina', muscle: 'Costas', equipment: 'Máquina' },
  { id: 'lateral-raise', name: 'Elevação lateral máquina', muscle: 'Ombros', equipment: 'Máquina' }, { id: 'cable-lateral', name: 'Elevação lateral na polia', muscle: 'Ombros', equipment: 'Polia' },
  { id: 'shoulder-press', name: 'Desenvolvimento de ombros máquina', muscle: 'Ombros', equipment: 'Máquina' }, { id: 'reverse-fly', name: 'Crucifixo inverso máquina', muscle: 'Ombros', equipment: 'Máquina' },
  { id: 'leg-press', name: 'Leg press', muscle: 'Quadríceps', equipment: 'Máquina' }, { id: 'hack-squat', name: 'Agachamento hack', muscle: 'Quadríceps', equipment: 'Máquina' },
  { id: 'leg-extension', name: 'Cadeira extensora', muscle: 'Quadríceps', equipment: 'Máquina' }, { id: 'leg-curl', name: 'Mesa flexora', muscle: 'Posterior', equipment: 'Máquina' },
  { id: 'seated-leg-curl', name: 'Cadeira flexora', muscle: 'Posterior', equipment: 'Máquina' }, { id: 'hip-thrust', name: 'Hip thrust máquina', muscle: 'Glúteos', equipment: 'Máquina' },
  { id: 'abductor', name: 'Cadeira abdutora', muscle: 'Glúteos', equipment: 'Máquina' }, { id: 'adductor', name: 'Cadeira adutora', muscle: 'Adutores', equipment: 'Máquina' },
  { id: 'calf', name: 'Panturrilha máquina', muscle: 'Panturrilhas', equipment: 'Máquina' }, { id: 'scott', name: 'Rosca Scott máquina', muscle: 'Bíceps', equipment: 'Máquina' },
  { id: 'biceps-machine', name: 'Bíceps articulado', muscle: 'Bíceps', equipment: 'Máquina' }, { id: 'cable-curl', name: 'Rosca na polia', muscle: 'Bíceps', equipment: 'Polia' },
  { id: 'triceps-machine', name: 'Tríceps máquina', muscle: 'Tríceps', equipment: 'Máquina' }, { id: 'triceps-rope', name: 'Tríceps corda', muscle: 'Tríceps', equipment: 'Polia' },
  { id: 'triceps-bar', name: 'Tríceps barra na polia', muscle: 'Tríceps', equipment: 'Polia' }, { id: 'crunch-machine', name: 'Abdominal máquina', muscle: 'Abdômen', equipment: 'Máquina' },
  { id: 'cable-crunch', name: 'Abdominal na polia', muscle: 'Abdômen', equipment: 'Polia' },
];

const PT_EXERCISE_ALIASES = {
  'bench press': 'Supino reto', 'barbell bench press': 'Supino reto', 'incline bench press': 'Supino inclinado', 'incline dumbbell press': 'Supino inclinado com halteres',
  'chest fly': 'Voador', 'machine chest fly': 'Voador', 'pec deck': 'Peck deck', 'cable crossover': 'Crossover na polia', 'lat pulldown': 'Puxada alta',
  'pull down': 'Puxada alta', 'seated row': 'Remada baixa', 'cable row': 'Remada baixa na polia', 't bar row': 'Remada T-Bar', 'shoulder press': 'Desenvolvimento de ombros',
  'overhead press': 'Desenvolvimento de ombros', 'lateral raise': 'Elevação lateral', 'reverse fly': 'Crucifixo inverso', 'leg press': 'Leg press', 'leg extension': 'Cadeira extensora',
  'leg curl': 'Mesa flexora', 'seated leg curl': 'Cadeira flexora', 'hack squat': 'Agachamento hack', 'hip thrust': 'Hip thrust', 'calf raise': 'Panturrilha',
  'standing calf raise': 'Panturrilha em pé', 'seated calf raise': 'Panturrilha sentada', 'biceps curl': 'Rosca direta', 'barbell curl': 'Rosca direta',
  'dumbbell curl': 'Rosca alternada', 'preacher curl': 'Rosca Scott', 'cable curl': 'Rosca na polia', 'triceps pushdown': 'Tríceps na polia',
  'triceps rope pushdown': 'Tríceps corda', 'triceps extension': 'Tríceps extensão', 'cable crunch': 'Abdominal na polia', 'crunch': 'Abdominal',
};
const normalizeText = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const localizeExerciseName = (name) => {
  const raw = String(name || '').trim(); if (!raw) return '';
  const normalized = normalizeText(raw);
  const exact = Object.entries(PT_EXERCISE_ALIASES).find(([key]) => normalizeText(key) === normalized);
  if (exact) return exact[1];
  for (const [key, value] of Object.entries(PT_EXERCISE_ALIASES)) { const k = normalizeText(key); if (normalized.includes(k) || k.includes(normalized)) return value; }
  return raw;
};

export const calculateWorkoutStats = (workout) => { const sets = (workout.exercises || []).flatMap(e => e.sets || []); return { exercises: workout.exercises?.length || 0, sets: sets.length, volume: Math.round(sets.reduce((sum, s) => sum + (Number(s.weight ?? s.kg) || 0) * (Number(s.reps) || 0), 0)) }; };

// Exercícios criados pelo usuário (quando não existem no catálogo).
// São salvos junto com o plano (workout_plans.custom_exercises).
export const createCustomExercise = ({ name, muscle, equipment }) => ({
  id: `custom-${Date.now()}`, name: String(name).trim(), muscle: muscle || 'Geral', equipment: equipment || 'Diversos', custom: true,
});
export const findExerciseByName = (catalog, name) => catalog.find((item) => normalizeText(item.name) === normalizeText(name));

// Liga um nome digitado ("Hack 45°", "Adutora", "Tríceps francês") ao exercício do catálogo.
const STOPWORDS = new Set(['de', 'da', 'do', 'na', 'no', 'com', 'a', 'o', 'e', 'ou', 'em', 'para', 'pra', 'the']);
const SYNONYMS = [
  [/\babdomen\b/g, 'abdominal'], [/\bcabo\b/g, 'polia'], [/\bpec deck\b/g, 'peck deck'], [/\bombro\b/g, 'ombros'],
  [/\bhalter\b/g, 'halteres'], [/^hack\b/, 'agachamento hack'], [/^(adutora|adutor)$/, 'cadeira adutora'],
  [/^(abdutora|abdutor)$/, 'cadeira abdutora'], [/^extensora$/, 'cadeira extensora'], [/^flexora$/, 'cadeira flexora'],
  [/\bterra romeno\b/g, 'romeno'], [/\bpanturrilha em pe\b/g, 'panturrilha'],
];
const exerciseTokens = (value) => {
  let text = normalizeText(value);
  for (const [regex, replacement] of SYNONYMS) text = text.replace(regex, replacement);
  return text.split(' ').filter((token) => token && !STOPWORDS.has(token) && !/^\d+$/.test(token));
};
export const matchExercise = (catalog, name) => {
  const exact = findExerciseByName(catalog, name) || findExerciseByName(catalog, localizeExerciseName(name));
  if (exact) return exact;
  const wanted = exerciseTokens(localizeExerciseName(name));
  if (!wanted.length) return null;
  let best = null;
  let bestScore = 0;
  for (const item of catalog) {
    const tokens = exerciseTokens(item.name);
    if (!tokens.length) continue;
    const hits = wanted.filter((token) => tokens.includes(token)).length;
    if (!hits) continue;
    // Prioriza cobrir o nome digitado; desempata pelo nome do catálogo com menos palavras sobrando.
    const score = hits / wanted.length + (hits / tokens.length) * 0.5;
    if (score > bestScore) { best = item; bestScore = score; }
  }
  return bestScore >= 0.75 ? best : null;
};

// Catálogo fixo em português (personalizados + padrões + catálogo completo), sem depender de API externa.
export const buildExerciseCatalog = (customExercises = []) => {
  try { localStorage.removeItem('nutrix-exercise-catalog-v4'); } catch {}
  return [...customExercises, ...DEFAULT_EXERCISES, ...EXERCISE_CATALOG]
    .filter((item, index, all) => all.findIndex((x) => x.id === item.id || normalizeText(x.name) === normalizeText(item.name)) === index);
};
export const emptyWorkoutPlan = () => Object.fromEntries(WORKOUT_PLAN_DAYS.map(day => [day.id, { name: '', restSeconds: 90, exercises: [] }]));

const normalizePlan = (saved) => {
  const base = emptyWorkoutPlan();
  const source = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  for (const day of WORKOUT_PLAN_DAYS) base[day.id] = { ...base[day.id], ...(source[day.id] || {}) };
  return base;
};
const planHasExercises = (plan) => WORKOUT_PLAN_DAYS.some((day) => plan?.[day.id]?.exercises?.length);
const cleanCustomList = (value) => (Array.isArray(value) ? value : []).filter((item) => item?.id && item?.name).slice(0, 300);

// ---------- cache local (por usuário) ----------
// O Supabase é a fonte da verdade. O cache só serve para abrir sem internet.
const LEGACY_PLAN_KEY = 'nutrix-workouts-v1';
const LEGACY_CUSTOM_KEY = 'nutrix-custom-exercises-v1';

const readJson = (key) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const writeCache = (userId, data) => { try { localStorage.setItem(cacheKey(userId), JSON.stringify(data)); } catch {} };
const readLegacy = () => {
  const plan = readJson(LEGACY_PLAN_KEY);
  const custom = readJson(LEGACY_CUSTOM_KEY);
  return {
    plan: plan && typeof plan === 'object' && !Array.isArray(plan) ? normalizePlan(plan) : null,
    customExercises: cleanCustomList(custom),
  };
};
const clearLegacy = () => { try { localStorage.removeItem(LEGACY_PLAN_KEY); localStorage.removeItem(LEGACY_CUSTOM_KEY); } catch {} };

const isMissingColumn = (error) => error?.code === '42703' || error?.code === 'PGRST204';

async function upsertRemote(userId, days, customExercises) {
  let { error } = await supabase.from('workout_plans')
    .upsert({ user_id: userId, days, custom_exercises: customExercises }, { onConflict: 'user_id' });
  // Migração 20261202_workout_custom_exercises.sql ainda não aplicada: salva só o plano.
  if (error && isMissingColumn(error)) {
    ({ error } = await supabase.from('workout_plans').upsert({ user_id: userId, days }, { onConflict: 'user_id' }));
  }
  if (error) throw error;
}

/**
 * Carrega o plano do Supabase. Retorna { plan, customExercises, offline }.
 * - Sem linha no Supabase: migra o que existia no navegador (formato antigo) para a conta.
 * - Sem internet: usa o cache local deste usuário e marca offline = true.
 */
export async function loadWorkoutData(userId) {
  let { data, error } = await supabase.from('workout_plans').select('days, custom_exercises').eq('user_id', userId).maybeSingle();
  if (error && isMissingColumn(error)) {
    ({ data, error } = await supabase.from('workout_plans').select('days').eq('user_id', userId).maybeSingle());
  }

  if (error) {
    const cached = readJson(cacheKey(userId));
    if (cached) return { plan: normalizePlan(cached.plan), customExercises: cleanCustomList(cached.customExercises), offline: true };
    throw error;
  }

  if (data) {
    const result = { plan: normalizePlan(data.days), customExercises: cleanCustomList(data.custom_exercises) };
    // Exercícios personalizados antigos (só no navegador) entram na conta uma vez.
    const legacy = readLegacy();
    if (!result.customExercises.length && legacy.customExercises.length) {
      result.customExercises = legacy.customExercises;
      try { await upsertRemote(userId, result.plan, result.customExercises); } catch {}
    }
    clearLegacy();
    writeCache(userId, result);
    return { ...result, offline: false };
  }

  // Primeira vez com sincronização: aproveita o plano que estava só no navegador.
  const legacy = readLegacy();
  const result = { plan: legacy.plan || emptyWorkoutPlan(), customExercises: legacy.customExercises };
  if (planHasExercises(result.plan) || result.customExercises.length) {
    await upsertRemote(userId, result.plan, result.customExercises);
  }
  clearLegacy();
  writeCache(userId, result);
  return { ...result, offline: false };
}

/** Salva no Supabase e atualiza o cache. Lança erro se não sincronizar. */
export async function saveWorkoutPlan(userId, days, customExercises = []) {
  const result = { plan: normalizePlan(JSON.parse(JSON.stringify(days || {}))), customExercises: cleanCustomList(customExercises) };
  writeCache(userId, result);
  await upsertRemote(userId, result.plan, result.customExercises);
}


const blankSet = (source = {}) => ({ kg: source.kg ?? '', reps: source.reps ?? '', done: Boolean(source.done) });

/** Converte um treino importado (texto/IA) em plano, ligando nomes ao catálogo. */
export function mapImportedPlan(importedDays, catalog, now = Date.now()) {
  const next = emptyWorkoutPlan();
  for (const day of WORKOUT_PLAN_DAYS) {
    const incoming = importedDays?.[day.id] || {};
    next[day.id] = {
      name: incoming.name || '',
      restSeconds: incoming.restSeconds || 90,
      exercises: (incoming.exercises || []).map((incomingExercise, index) => {
        const localizedName = localizeExerciseName(incomingExercise.name);
        const match = matchExercise(catalog, localizedName);
        return {
          ...(match || { id: `import-${day.id}-${index}-${now}`, name: localizedName, muscle: incomingExercise.muscle || 'Geral', equipment: incomingExercise.equipment || 'Diversos' }),
          notes: incomingExercise.notes || '',
          sets: (incomingExercise.sets?.length ? incomingExercise.sets : [blankSet(), blankSet(), blankSet()]).map(blankSet),
        };
      }),
    };
  }
  return next;
}
