import { describe, it, expect } from 'vitest';
import { calculateGoals } from '../src/lib/calculations.js';
import { calculateMacroGoals, macroGoalsFromProfile, sumMacros, nutritionForGrams } from '../src/lib/macros.js';

describe('calculateGoals (Mifflin-St Jeor)', () => {
  it('homem 80 kg, 180 cm, 30 anos, moderado, manter', () => {
    // BMR = 800 + 1125 - 150 + 5 = 1780; x1.55 = 2759 -> arredonda para 2750
    expect(calculateGoals({ weightKg: 80, heightCm: 180, age: 30, sex: 'male', activity: 'moderate', goal: 'maintain' }))
      .toEqual({ kcal: 2750, water: 2800 });
  });

  it('mulher aplica -161 e o ajuste de perda de peso', () => {
    // BMR = 600 + 1031.25 - 125 - 161 = 1345.25; x1.2 = 1614.3; -400 = 1214.3 -> 1200
    expect(calculateGoals({ weightKg: 60, heightCm: 165, age: 25, sex: 'female', activity: 'sedentary', goal: 'lose' }).kcal).toBe(1200);
  });

  it('respeita o piso de 1200 kcal e o teto de água', () => {
    expect(calculateGoals({ weightKg: 40, heightCm: 140, age: 80, sex: 'female', activity: 'sedentary', goal: 'lose' }).kcal).toBe(1200);
    expect(calculateGoals({ weightKg: 250, heightCm: 200, age: 30, sex: 'male', activity: 'high', goal: 'gain' }).water).toBe(6000);
  });

  it('usa valores padrão com dados inválidos', () => {
    expect(calculateGoals({ weightKg: 'abc', heightCm: 0, age: 0 }).kcal).toBe(2000);
  });
});

describe('macros', () => {
  it('calcula proteína 2 g/kg, gordura 0,8 g/kg e o resto em carboidrato', () => {
    // 2000 - 140*4 - 56*9 = 936 -> 234 g
    expect(calculateMacroGoals(2000, 70)).toEqual({ protein: 140, fat: 56, carbs: 234 });
  });

  it('prefere as metas salvas no perfil', () => {
    expect(macroGoalsFromProfile({ daily_protein_goal_g: 180, daily_carbs_goal_g: 250, daily_fat_goal_g: 70 }))
      .toEqual({ protein: 180, carbs: 250, fat: 70 });
  });

  it('soma macros aceitando os dois formatos de campo', () => {
    expect(sumMacros([{ protein_g: 10, carbs_g: 20, fat_g: 5 }, { protein: 2, carbs: 3, fat: 1 }]))
      .toEqual({ protein: 12, carbs: 23, fat: 6 });
  });

  it('escala valores por 100 g para a porção', () => {
    expect(nutritionForGrams({ kcalPer100g: 130, proteinPer100g: 2.5, carbsPer100g: 28, fatPer100g: 0.3 }, 150))
      .toEqual({ grams: 150, kcal: 195, protein: 3.8, carbs: 42, fat: 0.5 });
  });
});

describe('rescaleEntry', async () => {
  const { rescaleEntry } = await import('../src/lib/macros.js');
  it('escala kcal e macros proporcionalmente à nova porção', () => {
    const entry = { grams: 100, kcal: 130, protein_g: 2.5, carbs_g: 28, fat_g: 0.3 };
    expect(rescaleEntry(entry, 200)).toEqual({ grams: 200, kcal: 260, protein: 5, carbs: 56, fat: 0.6 });
    expect(rescaleEntry(entry, 50)).toEqual({ grams: 50, kcal: 65, protein: 1.3, carbs: 14, fat: 0.2 });
  });
});
