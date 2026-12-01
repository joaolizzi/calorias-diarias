// Regras puras do recurso "O que comer?": opções, despensa, histórico e preferências.

export const MEALS = [
  { id: 'breakfast', label: 'Café da manhã' },
  { id: 'lunch', label: 'Almoço' },
  { id: 'snack', label: 'Lanche' },
  { id: 'dinner', label: 'Jantar' },
];

export const STYLES = [
  { id: 'balanced', label: 'Equilibrada' },
  { id: 'protein', label: 'Mais proteína' },
  { id: 'quick', label: 'Rápida' },
  { id: 'budget', label: 'Econômica' },
];

export const MODES = [
  { id: 'mixed', label: 'Misturar', description: 'Hábitos + receitas novas' },
  { id: 'familiar', label: 'O que eu já como', description: 'Mais próximo da sua rotina' },
  { id: 'recipes', label: 'Receitas novas', description: 'Mais ideias diferentes' },
];

export const TYPE_LABELS = {
  familiar: 'Sua rotina',
  variation: 'Variação',
  recipe: 'Receita',
  new: 'Nova ideia',
};

export const emptyPreferences = () => ({ liked: [], disliked: [] });

export function loadStoredPreferences(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(`nutrix-meal-preferences:${userId}`) || 'null');
    if (saved && Array.isArray(saved.liked) && Array.isArray(saved.disliked)) return saved;
  } catch {}
  return emptyPreferences();
}
const round1 = (value) => Math.round((Number(value) || 0) * 10) / 10;

export function currentMeal() {
  const hour = new Date().getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 19) return 'snack';
  return 'dinner';
}

export function normalizeName(value) {
  return String(value || '').trim().toLocaleLowerCase('pt-BR');
}

export function parsePantry(value) {
  const seen = new Set();
  return String(value || '')
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter((item) => {
      const key = normalizeName(item);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 40);
}

export function buildHistoryProfile(entries) {
  const map = new Map();

  for (const entry of entries || []) {
    const name = String(entry?.name || '').trim();
    if (!name) continue;
    const key = normalizeName(name);
    const current = map.get(key) || {
      name,
      count: 0,
      kcal: 0,
      grams: 0,
      gramsCount: 0,
      meals: {},
    };

    current.count += 1;
    current.kcal += Number(entry?.kcal || 0);
    if (Number(entry?.grams || 0) > 0) {
      current.grams += Number(entry.grams);
      current.gramsCount += 1;
    }
    if (entry?.meal) current.meals[entry.meal] = (current.meals[entry.meal] || 0) + 1;
    map.set(key, current);
  }

  return [...map.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 20)
    .map((item) => {
      const meal = Object.entries(item.meals).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
      return {
        name: item.name,
        count: item.count,
        avgKcal: Math.round(item.kcal / Math.max(1, item.count)),
        avgGrams: item.gramsCount ? Math.round(item.grams / item.gramsCount) : 0,
        meal,
      };
    });
}

export function kcalDistance(kcal, target) {
  const difference = Math.round(Number(kcal || 0) - Number(target || 0));
  if (Math.abs(difference) <= 20) return 'quase exato';
  return difference > 0 ? `+${difference} kcal` : `${difference} kcal`;
}

export function recalculateSuggestion(suggestion, ingredients) {
  const totals = ingredients.reduce((sum, item) => ({
    kcal: sum.kcal + Number(item.kcal || 0),
    protein: sum.protein + Number(item.protein || 0),
    carbs: sum.carbs + Number(item.carbs || 0),
    fat: sum.fat + Number(item.fat || 0),
  }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });

  return {
    ...suggestion,
    ingredients,
    kcal: Math.round(totals.kcal),
    protein: round1(totals.protein),
    carbs: round1(totals.carbs),
    fat: round1(totals.fat),
  };
}


/**
 * Marca uma sugestão como curtida/não curtida (ou desmarca se já estava).
 * Mantém no máximo 25 por lista e tira da lista oposta.
 */
export function togglePreference(current, suggestion, value) {
  const key = normalizeName(suggestion?.name);
  const summary = {
    name: suggestion.name,
    ingredients: (suggestion.ingredients || []).map((item) => item.name).filter(Boolean).slice(0, 12),
    at: new Date().toISOString(),
  };
  const alreadyActive = current[value].some((item) => normalizeName(item.name) === key);
  const opposite = value === 'liked' ? 'disliked' : 'liked';
  return {
    ...current,
    [value]: alreadyActive
      ? current[value].filter((item) => normalizeName(item.name) !== key)
      : [summary, ...current[value].filter((item) => normalizeName(item.name) !== key)].slice(0, 25),
    [opposite]: current[opposite].filter((item) => normalizeName(item.name) !== key),
  };
}

/** Status da sugestão nas preferências: 'liked' | 'disliked' | null. */
export function preferenceStatus(preferences, suggestion) {
  const key = normalizeName(suggestion?.name);
  if (preferences.liked.some((item) => normalizeName(item.name) === key)) return 'liked';
  if (preferences.disliked.some((item) => normalizeName(item.name) === key)) return 'disliked';
  return null;
}
