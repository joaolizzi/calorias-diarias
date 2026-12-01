// Regras de "dia dentro da meta" e cálculo de sequências (streaks).
// Funções puras: usadas pelo Dashboard (sequência) e pelo Histórico (consistência).

// Faixa de calorias considerada "na meta" para cada objetivo, em fração da meta diária.
// Perder peso: passar muito da meta NÃO conta; ganhar massa: ficar abaixo NÃO conta.
export const KCAL_TARGET_RANGES = {
  lose: { min: 0.8, max: 1.05 },
  maintain: { min: 0.9, max: 1.1 },
  gain: { min: 0.95, max: 1.2 },
  default: { min: 0.9, max: 1.15 },
};

export function kcalRangeFor(objective) {
  return KCAL_TARGET_RANGES[objective] || KCAL_TARGET_RANGES.default;
}

/** O dia está dentro da faixa de calorias do objetivo? Dia sem registro nunca conta. */
export function isKcalOnTarget(kcal, goal, objective) {
  const value = Number(kcal) || 0;
  const target = Number(goal) || 0;
  if (value <= 0 || target <= 0) return false;
  const { min, max } = kcalRangeFor(objective);
  return value >= target * min && value <= target * max;
}

/** Estado do dia para a faixa de consistência: 'none' | 'hit' | 'miss'. */
export function kcalDayState(kcal, goal, objective) {
  if ((Number(kcal) || 0) <= 0) return 'none';
  return isKcalOnTarget(kcal, goal, objective) ? 'hit' : 'miss';
}

/** Água: bater ou passar da meta conta. */
export function isWaterOnTarget(ml, goal) {
  const target = Number(goal) || 0;
  return target > 0 && (Number(ml) || 0) >= target;
}

/** Soma um campo das entradas por dia: { 'YYYY-MM-DD': total }. */
export function totalsByDay(entries, field) {
  const map = {};
  for (const entry of entries || []) {
    if (!entry?.day) continue;
    map[entry.day] = (map[entry.day] || 0) + (Number(entry[field]) || 0);
  }
  return map;
}

/**
 * Conta dias seguidos dentro da meta.
 * `days` vem em ordem crescente e termina em hoje.
 * Hoje ainda está em andamento: conta só se já bateu a meta, mas não quebra a sequência.
 * Retorna { count, todayDone }.
 */
export function computeStreak(days, isHit) {
  if (!days?.length) return { count: 0, todayDone: false };
  const last = days.length - 1;
  let count = 0;
  for (let i = last - 1; i >= 0; i -= 1) {
    if (isHit(days[i])) count += 1;
    else break;
  }
  const todayDone = Boolean(isHit(days[last]));
  return { count: count + (todayDone ? 1 : 0), todayDone };
}
