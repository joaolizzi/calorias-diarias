import { describe, it, expect, beforeEach, vi } from 'vitest';

// localStorage simples para o ambiente Node.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
};

// Supabase falso: guarda linhas de workout_plans em memória.
const db = { rows: new Map(), fail: false, upserts: [] };
vi.mock('../src/lib/supabase.js', () => {
  const from = () => {
    const q = {
      select: () => q,
      eq: (_c, id) => { q.id = id; return q; },
      maybeSingle: async () => (db.fail ? { data: null, error: { message: 'offline' } } : { data: db.rows.get(q.id) || null, error: null }),
      upsert: async (row) => {
        if (db.fail) return { error: { message: 'offline' } };
        db.upserts.push(row);
        db.rows.set(row.user_id, { days: row.days, custom_exercises: row.custom_exercises });
        return { error: null };
      },
    };
    return q;
  };
  return { supabase: { from } };
});

const { loadWorkoutData, saveWorkoutPlan, emptyWorkoutPlan } = await import('../src/lib/workouts.js');
const { clearWorkoutCache, cacheKey } = await import('../src/lib/workoutCache.js');

const planWith = (name) => ({ ...emptyWorkoutPlan(), monday: { name, restSeconds: 90, exercises: [{ id: 'x', name: 'Supino', sets: [] }] } });
// Object.keys(localStorage) no navegador lista as chaves; aqui simulamos.
const realKeys = Object.keys;
Object.keys = (obj) => (obj === globalThis.localStorage ? [...store.keys()] : realKeys(obj));

beforeEach(() => { store.clear(); db.rows.clear(); db.fail = false; db.upserts = []; });

describe('plano de treino', () => {
  it('migra o plano antigo do navegador para a conta na primeira vez', async () => {
    store.set('nutrix-workouts-v1', JSON.stringify(planWith('PUSH antigo')));
    store.set('nutrix-custom-exercises-v1', JSON.stringify([{ id: 'custom-1', name: 'Meu exercício' }]));
    const result = await loadWorkoutData('user-a');
    expect(result.plan.monday.name).toBe('PUSH antigo');
    expect(result.customExercises).toHaveLength(1);
    expect(db.rows.get('user-a').days.monday.name).toBe('PUSH antigo');
    expect(store.has('nutrix-workouts-v1')).toBe(false);
  });

  it('o Supabase vence o cache local (outro aparelho salvou depois)', async () => {
    db.rows.set('user-a', { days: planWith('Versão nova'), custom_exercises: [] });
    store.set(cacheKey('user-a'), JSON.stringify({ plan: planWith('Versão velha'), customExercises: [] }));
    expect((await loadWorkoutData('user-a')).plan.monday.name).toBe('Versão nova');
  });

  it('não mostra o plano de um usuário para outro', async () => {
    await saveWorkoutPlan('user-a', planWith('Treino do A'));
    const b = await loadWorkoutData('user-b');
    expect(b.plan.monday.name).toBe('');
    expect(db.rows.has('user-b')).toBe(false); // plano vazio não cria linha
  });

  it('sem internet usa o cache do próprio usuário', async () => {
    await saveWorkoutPlan('user-a', planWith('Offline ok'));
    db.fail = true;
    const result = await loadWorkoutData('user-a');
    expect(result.offline).toBe(true);
    expect(result.plan.monday.name).toBe('Offline ok');
    await expect(loadWorkoutData('user-b')).rejects.toBeTruthy();
  });

  it('erro ao salvar chega na tela (não é engolido)', async () => {
    db.fail = true;
    await expect(saveWorkoutPlan('user-a', planWith('x'))).rejects.toBeTruthy();
  });

  it('clearWorkoutCache apaga só os caches de treino', async () => {
    store.set(cacheKey('user-a'), '{}');
    store.set('nutrix-theme', 'dark');
    clearWorkoutCache();
    expect(store.has(cacheKey('user-a'))).toBe(false);
    expect(store.get('nutrix-theme')).toBe('dark');
  });
});

describe('mapImportedPlan', async () => {
  const { mapImportedPlan, buildExerciseCatalog } = await import('../src/lib/workouts.js');
  it('liga nomes ao catálogo e completa séries', () => {
    const plan = mapImportedPlan({ monday: { name: 'Push', exercises: [{ name: 'Leg press', sets: [{ kg: '100', reps: '10' }] }, { name: 'Exercício inventado xyz' }] } }, buildExerciseCatalog([]), 1);
    expect(plan.monday.exercises[0].id).toBe('leg-press');
    expect(plan.monday.exercises[0].sets).toEqual([{ kg: '100', reps: '10', done: false }]);
    expect(plan.monday.exercises[1].id).toBe('import-monday-1-1');
    expect(plan.monday.exercises[1].sets).toHaveLength(3);
    expect(plan.tuesday.exercises).toEqual([]);
  });
});
