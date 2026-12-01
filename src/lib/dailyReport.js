// Relatório diário em texto (botão "Baixar relatório" do Dashboard).
import { sumMacros } from './macros.js';
import { fmtDateLabel } from './dates.js';

const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'];
const MEAL_META = {
  breakfast: { label: 'Café da manhã' },
  lunch: { label: 'Almoço' },
  snack: { label: 'Lanche' },
  dinner: { label: 'Jantar' },
};

function reportTime(value) {
  if (!value) return '--:--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function round1(value) {
  return Math.round((Number(value) || 0) * 10) / 10;
}

export function buildDailyReport({
  day,
  kcalConsumed,
  kcalGoal,
  waterConsumed,
  waterGoal,
  macroTotals,
  macroGoals,
  foodEntries,
  waterEntries,
  waterStreak,
  kcalStreak,
}) {
  const kcalRemaining = Math.max(0, kcalGoal - kcalConsumed);
  const waterRemaining = Math.max(0, waterGoal - waterConsumed);
  const lines = [];

  lines.push('NUTRIX — RELATÓRIO DIÁRIO');
  lines.push('='.repeat(42));
  lines.push(`Data: ${fmtDateLabel(day)} (${day})`);
  lines.push(`Gerado em: ${new Date().toLocaleString('pt-BR')}`);
  lines.push('');

  lines.push('RESUMO DO DIA');
  lines.push('-'.repeat(42));
  lines.push(`Calorias: ${Math.round(kcalConsumed)} / ${Math.round(kcalGoal)} kcal`);
  lines.push(`Calorias restantes: ${Math.round(kcalRemaining)} kcal`);
  lines.push(`Água: ${Math.round(waterConsumed)} / ${Math.round(waterGoal)} ml`);
  lines.push(`Água restante: ${Math.round(waterRemaining)} ml`);
  lines.push(`Sequência de água: ${waterStreak} dia(s)`);
  lines.push(`Sequência de calorias: ${kcalStreak} dia(s)`);
  lines.push('');

  lines.push('MACRONUTRIENTES');
  lines.push('-'.repeat(42));
  lines.push(`Proteína: ${round1(macroTotals.protein)} / ${Math.round(macroGoals.protein)} g`);
  lines.push(`Carboidratos: ${round1(macroTotals.carbs)} / ${Math.round(macroGoals.carbs)} g`);
  lines.push(`Gorduras: ${round1(macroTotals.fat)} / ${Math.round(macroGoals.fat)} g`);
  lines.push('');

  lines.push('REFEIÇÕES');
  lines.push('-'.repeat(42));
  for (const meal of MEALS) {
    const mealEntries = foodEntries
      .filter((entry) => entry.meal === meal)
      .sort((a, b) => new Date(a.consumed_at || 0) - new Date(b.consumed_at || 0));
    const mealKcal = mealEntries.reduce((sum, entry) => sum + Number(entry.kcal || 0), 0);
    const mealMacros = sumMacros(mealEntries);

    lines.push(`${MEAL_META[meal].label.toUpperCase()} — ${Math.round(mealKcal)} kcal`);
    if (!mealEntries.length) {
      lines.push('  Nenhum alimento registrado.');
    } else {
      for (const entry of mealEntries) {
        const grams = Number(entry.grams || 0);
        const protein = Number(entry.protein_g ?? entry.protein ?? 0);
        const carbs = Number(entry.carbs_g ?? entry.carbs ?? 0);
        const fat = Number(entry.fat_g ?? entry.fat ?? 0);
        lines.push(
          `  ${reportTime(entry.consumed_at)} · ${entry.name}` +
          `${grams > 0 ? ` · ${Math.round(grams)} g` : ''}` +
          ` · ${Math.round(Number(entry.kcal || 0))} kcal` +
          ` · P ${round1(protein)}g | C ${round1(carbs)}g | G ${round1(fat)}g`,
        );
      }
      lines.push(`  Total: P ${round1(mealMacros.protein)}g | C ${round1(mealMacros.carbs)}g | G ${round1(mealMacros.fat)}g`);
    }
    lines.push('');
  }

  lines.push('HIDRATAÇÃO');
  lines.push('-'.repeat(42));
  const orderedWater = [...waterEntries].sort((a, b) => new Date(a.consumed_at || 0) - new Date(b.consumed_at || 0));
  if (!orderedWater.length) {
    lines.push('Nenhum registro de água.');
  } else {
    for (const entry of orderedWater) {
      lines.push(`${reportTime(entry.consumed_at)} · +${Math.round(Number(entry.ml || 0))} ml`);
    }
    lines.push(`Total: ${Math.round(waterConsumed)} ml`);
  }

  lines.push('');
  lines.push('Relatório gerado pelo Nutrix.');
  return lines.join('\r\n');
}


/** Baixa um texto como arquivo .txt (UTF-8 com BOM para abrir certo no Windows). */
export function downloadTextFile(filename, content) {
  const blob = new Blob(['\uFEFF', content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
