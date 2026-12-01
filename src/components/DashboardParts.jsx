// Partes visuais do Dashboard: tabela de macros e lista de refeições.
import Icon from './Icon.jsx';
import FoodSection from './FoodSection.jsx';
import useGrow from './useGrow.js';
import { sumMacros } from '../lib/macros.js';
import { fmtNum, fmtInt, pctOf } from './format.js';

export const MEAL_META = {
  breakfast: { label: 'Café da manhã' },
  lunch: { label: 'Almoço' },
  snack: { label: 'Lanche' },
  dinner: { label: 'Jantar' },
};

export function MacroRows({ totals, goals }) {
  const rows = [
    { key: 'protein', name: 'Proteína', value: totals.protein, goal: goals.protein },
    { key: 'carbs', name: 'Carboidratos', value: totals.carbs, goal: goals.carbs },
    { key: 'fat', name: 'Gorduras', value: totals.fat, goal: goals.fat },
  ];
  return (
    <div className="macro-table">
      <div className="macro-rule" aria-hidden="true" />
      <div className="macro-table-head">
        <h3>Macronutrientes</h3>
        <span>consumido / meta</span>
      </div>
      {rows.map((row) => {
        const pct = pctOf(row.value, row.goal);
        const label = `${row.name}: ${fmtNum(row.value, 0)} de ${fmtNum(row.goal, 0)} gramas, ${pct}%`;
        return (
          <div className={`macro-row macro-${row.key}`} key={row.key}>
            <span className="macro-name">{row.name}</span>
            <MacroBar pct={pct} label={label} />
            <span className="macro-values num">{fmtNum(row.value, 0)} / {fmtNum(row.goal, 0)} g</span>
            <span className="macro-pct num">{pct}%</span>
          </div>
        );
      })}
    </div>
  );
}

function MacroBar({ pct, label }) {
  const shown = useGrow(pct);
  return <div className="macro-bar" role="img" aria-label={label}><i style={{ width: `${shown}%` }} /></div>;
}

export function MealAccordion({ meals, openMeal, onToggle, foodEntries, onChange, focusAction, dayKcal, kcalGoal }) {
  return (
    <div className="meal-list">
      {meals.map((meal) => {
        const entries = foodEntries.filter((entry) => entry.meal === meal);
        const label = MEAL_META[meal].label;
        const isOpen = openMeal === meal;
        const kcal = entries.reduce((sum, entry) => sum + Number(entry.kcal || 0), 0);
        const macros = sumMacros(entries);
        const count = `${entries.length} ${entries.length === 1 ? 'item' : 'itens'}`;
        const empty = entries.length === 0;
        const panelId = `meal-panel-${meal}`;

        return (
          <div className={`meal-row ${isOpen ? 'open' : ''}`} key={meal}>
            {empty && !isOpen ? (
              <div className="meal-head meal-head-empty">
                <span className="meal-name">{label}</span>
                <span className="meal-summary">Nada registrado ainda</span>
                <button type="button" className="btn meal-add" onClick={() => onToggle(meal)}>
                  <Icon name="plus" size={17} />
                  Registrar {label.toLowerCase()}
                </button>
              </div>
            ) : (
              <button type="button" className="meal-head" aria-expanded={isOpen} aria-controls={panelId} onClick={() => onToggle(meal)}>
                <span className="meal-name">{label}</span>
                <span className="meal-summary num">
                  {empty ? 'Nada registrado ainda' : `${count} · P ${fmtNum(macros.protein)} · C ${fmtNum(macros.carbs)} · G ${fmtNum(macros.fat)}`}
                </span>
                <span className="meal-kcal num">{fmtInt(kcal)} kcal</span>
                <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} className="meal-chevron" />
              </button>
            )}
            {isOpen && (
              <div className="active-meal-panel" id={panelId}>
                <FoodSection key={`${meal}-${focusAction || 'default'}`} meal={meal} entries={entries} onChange={onChange} initialAction={focusAction} dayKcal={dayKcal} kcalGoal={kcalGoal} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

