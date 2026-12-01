import { useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { updateFood } from '../lib/supabase.js';
import { entryMacros, rescaleEntry } from '../lib/macros.js';
import { toast } from './Toast.jsx';
import Modal from './Modal.jsx';

const MEAL_OPTIONS = [
  ['breakfast', 'Café da manhã'], ['lunch', 'Almoço'], ['snack', 'Lanche'], ['dinner', 'Jantar'],
];

/**
 * Edita um alimento já registrado.
 * Com gramatura: muda a porção e kcal/macros acompanham proporcionalmente.
 * Sem gramatura (registro manual só com kcal): edita os valores diretamente.
 */
export default function EditFoodModal({ entry, onClose, onSaved }) {
  const { user } = useAuth();
  const hasGrams = Number(entry.grams) > 0;
  const original = entryMacros(entry);
  const [name, setName] = useState(entry.name || '');
  const [meal, setMeal] = useState(entry.meal || 'snack');
  const [grams, setGrams] = useState(hasGrams ? String(entry.grams) : '');
  const [kcal, setKcal] = useState(String(entry.kcal ?? ''));
  const [protein, setProtein] = useState(String(original.protein));
  const [carbs, setCarbs] = useState(String(original.carbs));
  const [fat, setFat] = useState(String(original.fat));
  const [busy, setBusy] = useState(false);

  const scaled = useMemo(() => (hasGrams ? rescaleEntry(entry, Number(grams) || 1) : null), [entry, grams, hasGrams]);

  const save = async () => {
    const finalName = name.trim();
    if (!finalName) { toast('Informe o nome do alimento', { type: 'error' }); return; }
    let values;
    if (hasGrams) {
      const g = Math.round(Number(grams));
      if (!Number.isFinite(g) || g <= 0 || g > 3000) { toast('Porção inválida (1 a 3000 g)', { type: 'error' }); return; }
      values = { ...scaled };
    } else {
      const k = Math.round(Number(kcal));
      if (!Number.isFinite(k) || k < 0 || k > 5000) { toast('Kcal inválido (0 a 5000)', { type: 'error' }); return; }
      values = { grams: null, kcal: k, protein: Number(protein) || 0, carbs: Number(carbs) || 0, fat: Number(fat) || 0 };
    }

    setBusy(true);
    try {
      await updateFood(user.id, entry.id, { meal, name: finalName, ...values });
      toast('Registro atualizado');
      await onSaved();
      onClose();
    } catch (e) { toast(e.message || 'Falha ao salvar', { type: 'error' }); }
    finally { setBusy(false); }
  };

  return (
    <Modal title="Editar registro" onClose={onClose} className="add-food-modal">
      <div className="field">
        <label htmlFor="ef-name">Nome do alimento</label>
        <input id="ef-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
      </div>
      <div className="field">
        <label htmlFor="ef-meal">Refeição</label>
        <select id="ef-meal" value={meal} onChange={(e) => setMeal(e.target.value)}>
          {MEAL_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {hasGrams ? (
        <>
          <div className="field">
            <label htmlFor="ef-grams">Porção (gramas)</label>
            <input id="ef-grams" type="number" min="1" max="3000" value={grams} onChange={(e) => setGrams(e.target.value)} inputMode="numeric" />
          </div>
          <div className="nutrition-preview">
            <div className="muted num">Antes: {entry.grams} g · {entry.kcal} kcal</div>
            <div className="nutrition-preview-kcal num">{scaled?.kcal || 0} kcal</div>
            <div className="nutrition-preview-macros num">
              <span><b>{Number(scaled?.protein || 0).toFixed(1)}</b> g proteína</span>
              <span><b>{Number(scaled?.carbs || 0).toFixed(1)}</b> g carboidratos</span>
              <span><b>{Number(scaled?.fat || 0).toFixed(1)}</b> g gorduras</span>
            </div>
          </div>
        </>
      ) : (
        <div className="manual-nutrition-grid">
          <div className="goal-field"><label htmlFor="ef-k">Calorias</label><div className="goal-field-row"><input id="ef-k" type="number" min="0" max="5000" value={kcal} onChange={(e) => setKcal(e.target.value)} inputMode="numeric" /><span className="goal-field-unit muted">kcal</span></div></div>
          <div className="goal-field"><label htmlFor="ef-p">Proteína</label><div className="goal-field-row"><input id="ef-p" type="number" min="0" max="500" step="0.1" value={protein} onChange={(e) => setProtein(e.target.value)} /><span className="goal-field-unit muted">g</span></div></div>
          <div className="goal-field"><label htmlFor="ef-c">Carboidratos</label><div className="goal-field-row"><input id="ef-c" type="number" min="0" max="1000" step="0.1" value={carbs} onChange={(e) => setCarbs(e.target.value)} /><span className="goal-field-unit muted">g</span></div></div>
          <div className="goal-field"><label htmlFor="ef-f">Gorduras</label><div className="goal-field-row"><input id="ef-f" type="number" min="0" max="500" step="0.1" value={fat} onChange={(e) => setFat(e.target.value)} /><span className="goal-field-unit muted">g</span></div></div>
        </div>
      )}

      <div className="actions">
        <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancelar</button>
        <button type="button" className="btn primary" onClick={save} disabled={busy}>{busy ? 'Salvando…' : 'Salvar alterações'}</button>
      </div>
    </Modal>
  );
}
