import { describe, it, expect } from 'vitest';
import { parsePantry, buildHistoryProfile, recalculateSuggestion, kcalDistance, togglePreference, preferenceStatus, emptyPreferences } from '../src/lib/mealSuggestions.js';

describe('mealSuggestions', () => {
  it('parsePantry separa por vírgula/linha e remove repetidos', () => {
    expect(parsePantry('Ovo, arroz\nfeijão; ovo ,  ')).toEqual(['Ovo', 'arroz', 'feijão']);
  });

  it('buildHistoryProfile agrupa por nome e calcula médias', () => {
    const profile = buildHistoryProfile([
      { name: 'Arroz', kcal: 200, grams: 150, meal: 'lunch' },
      { name: 'arroz', kcal: 100, grams: 50, meal: 'lunch' },
      { name: 'Café', kcal: 10, meal: 'breakfast' },
    ]);
    expect(profile[0]).toEqual({ name: 'Arroz', count: 2, avgKcal: 150, avgGrams: 100, meal: 'lunch' });
    expect(profile[1].avgGrams).toBe(0);
  });

  it('recalculateSuggestion soma os ingredientes', () => {
    const result = recalculateSuggestion({ id: 's1', name: 'Prato' }, [
      { kcal: 100.4, protein: 10.04, carbs: 5, fat: 1 },
      { kcal: 200.4, protein: 2, carbs: 20.06, fat: 3 },
    ]);
    expect(result).toMatchObject({ kcal: 301, protein: 12, carbs: 25.1, fat: 4 });
  });

  it('kcalDistance', () => {
    expect(kcalDistance(510, 500)).toBe('quase exato');
    expect(kcalDistance(580, 500)).toBe('+80 kcal');
    expect(kcalDistance(400, 500)).toBe('-100 kcal');
  });

  it('togglePreference curte, desfaz e troca de lista', () => {
    const suggestion = { name: 'Omelete', ingredients: [{ name: 'Ovo' }] };
    let prefs = togglePreference(emptyPreferences(), suggestion, 'liked');
    expect(preferenceStatus(prefs, suggestion)).toBe('liked');
    prefs = togglePreference(prefs, suggestion, 'disliked');
    expect(preferenceStatus(prefs, suggestion)).toBe('disliked');
    expect(prefs.liked).toHaveLength(0);
    prefs = togglePreference(prefs, suggestion, 'disliked');
    expect(preferenceStatus(prefs, suggestion)).toBeNull();
  });
});
