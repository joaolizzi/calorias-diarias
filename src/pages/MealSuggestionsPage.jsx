import { useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import ProfessionalHeader from '../components/ProfessionalHeader.jsx';
import Icon from '../components/Icon.jsx';
import SuggestionCard from '../components/SuggestionCard.jsx';
import { toast } from '../components/Toast.jsx';
import { addFood } from '../lib/supabase.js';
import { getIngredientSwaps, getMealSuggestions } from '../lib/gemini.js';
import { today } from '../lib/dates.js';
import {
  MEALS, STYLES, MODES, currentMeal, normalizeName, parsePantry,
  recalculateSuggestion, togglePreference, preferenceStatus,
} from '../lib/mealSuggestions.js';
import { useMealPreferences, usePantry, useSuggestionContext } from '../hooks/useMealSuggestionData.js';

export default function MealSuggestionsPage({ theme, setTheme }) {
  const { user } = useAuth();
  const { profile, todayEntries, history, loading, refreshToday } = useSuggestionContext(user.id);
  const [targetKcal, setTargetKcal] = useState(500);
  const [meal, setMeal] = useState(currentMeal);
  const [style, setStyle] = useState('balanced');
  const [mode, setMode] = useState('mixed');
  const [notes, setNotes] = useState('');
  const { pantryInput, setPantryInput, pantryMode, setPantryMode } = usePantry(user.id);
  const [preferences, setPreferences] = useMealPreferences(user.id);
  const [suggestions, setSuggestions] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [swapPanel, setSwapPanel] = useState({ key: null, loading: false, options: [] });

  const pantry = useMemo(() => parsePantry(pantryInput), [pantryInput]);

  const consumedToday = useMemo(
    () => todayEntries.reduce((sum, entry) => sum + Number(entry?.kcal || 0), 0),
    [todayEntries],
  );
  const dailyGoal = Number(profile?.daily_kcal_goal || 2000);
  const remainingToday = Math.max(0, Math.round(dailyGoal - consumedToday));

  const preferencePayload = useMemo(() => ({
    liked: preferences.liked.map(({ name, ingredients }) => ({ name, ingredients })),
    disliked: preferences.disliked.map(({ name, ingredients }) => ({ name, ingredients })),
  }), [preferences]);

  const addPantryItem = (name) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    const current = parsePantry(pantryInput);
    if (current.some((item) => normalizeName(item) === normalizeName(clean))) return;
    setPantryInput([...current, clean].join(', '));
  };

  const removePantryItem = (name) => {
    setPantryInput(pantry.filter((item) => normalizeName(item) !== normalizeName(name)).join(', '));
  };

  const getPreferenceStatus = (suggestion) => preferenceStatus(preferences, suggestion);
  const rememberPreference = (suggestion, value) => setPreferences((current) => togglePreference(current, suggestion, value));

  const generate = async () => {
    const kcal = Math.round(Number(targetKcal));
    if (!Number.isFinite(kcal) || kcal < 100 || kcal > 2000) {
      toast('Escolha entre 100 e 2.000 kcal para a refeição', { type: 'error' });
      return;
    }
    if (pantryMode === 'only' && pantry.length === 0) {
      toast('Adicione pelo menos um ingrediente em "O que tenho em casa"', { type: 'error' });
      return;
    }

    setGenerating(true);
    setSwapPanel({ key: null, loading: false, options: [] });
    try {
      const data = await getMealSuggestions({
        targetKcal: kcal,
        meal,
        style,
        mode,
        notes: notes.trim(),
        history,
        pantry,
        pantryMode,
        feedback: preferencePayload,
      });
      setSuggestions(data);
      if (!data.length) toast('Não encontrei sugestões agora. Tente novamente.', { type: 'error' });
    } catch (error) {
      toast(error?.message || 'Falha ao buscar sugestões', { type: 'error' });
    } finally {
      setGenerating(false);
    }
  };

  const requestSwap = async (suggestion, ingredient, ingredientIndex) => {
    const key = `${suggestion.id}:${ingredientIndex}`;
    if (swapPanel.key === key && !swapPanel.loading) {
      setSwapPanel({ key: null, loading: false, options: [] });
      return;
    }

    setSwapPanel({ key, loading: true, options: [] });
    try {
      const options = await getIngredientSwaps({
        ingredient,
        suggestionName: suggestion.name,
        otherIngredients: suggestion.ingredients.filter((_, index) => index !== ingredientIndex).map((item) => item.name),
        pantry,
        pantryMode,
        history: history.map((item) => item.name),
        feedback: preferencePayload,
      });
      setSwapPanel({ key, loading: false, options });
    } catch (error) {
      setSwapPanel({ key: null, loading: false, options: [] });
      toast(error?.message || 'Não foi possível buscar substituições', { type: 'error' });
    }
  };

  const applySwap = (suggestionId, ingredientIndex, replacement) => {
    setSuggestions((current) => current.map((suggestion) => {
      if (suggestion.id !== suggestionId) return suggestion;
      const ingredients = suggestion.ingredients.map((item, index) => index === ingredientIndex ? replacement : item);
      return recalculateSuggestion(suggestion, ingredients);
    }));
    setSwapPanel({ key: null, loading: false, options: [] });
    toast(`Troquei por ${replacement.name} mantendo as calorias próximas`);
  };

  const addSuggestion = async (suggestion) => {
    if (!suggestion?.ingredients?.length) return;
    setAddingId(suggestion.id);
    try {
      const day = today();
      for (const ingredient of suggestion.ingredients) {
        await addFood(user.id, day, {
          meal,
          name: ingredient.name,
          grams: ingredient.grams,
          kcal: ingredient.kcal,
          protein: ingredient.protein,
          carbs: ingredient.carbs,
          fat: ingredient.fat,
          source: 'meal-suggestion',
          confidence: 'medium',
        });
      }
      await refreshToday();
      toast(`${suggestion.name} adicionada ao seu dia`);
    } catch (error) {
      toast(error?.message || 'Não foi possível registrar a sugestão', { type: 'error' });
    } finally {
      setAddingId(null);
    }
  };

  const applyRemaining = () => {
    const value = Math.max(100, Math.min(1200, remainingToday || 500));
    setTargetKcal(value);
  };

  const mealLabel = MEALS.find((item) => item.id === meal)?.label || 'dia';

  return (
    <div className="app-shell">
      <ProfessionalHeader theme={theme} setTheme={setTheme} />

      <main className="page" id="conteudo">
        <div className="page-inner">
          <header className="page-head">
            <div>
              <p className="page-date">Planejamento</p>
              <h1>O que comer agora?</h1>
              <p className="page-lead">Escolha quantas calorias quer comer. O Nutrix combina seu histórico, suas preferências e o que você tem em casa.</p>
            </div>
          </header>

          <div className="suggest-layout">
            <section className="card suggest-form" aria-labelledby="h-busca">
              <div className="card-head">
                <h2 id="h-busca">Monte a busca</h2>
                <span className="muted suggest-history-note">{loading ? 'Lendo histórico…' : `${history.length} alimentos frequentes`}</span>
              </div>

              <div className="suggest-budget">
                <div>
                  <span className="muted">Restante hoje</span>
                  <strong className="num">{remainingToday.toLocaleString('pt-BR')} kcal</strong>
                  <small className="muted num">{Math.round(consumedToday).toLocaleString('pt-BR')} de {dailyGoal.toLocaleString('pt-BR')} kcal consumidas</small>
                </div>
                <button type="button" className="btn" onClick={applyRemaining}>Usar esse valor</button>
              </div>

              <div className="field">
                <label htmlFor="meal-target-kcal">Quero comer aproximadamente</label>
                <div className="goal-field-row">
                  <input id="meal-target-kcal" type="number" min="100" max="2000" step="25" value={targetKcal} onChange={(event) => setTargetKcal(event.target.value)} />
                  <span className="goal-field-unit muted">kcal</span>
                </div>
                <div className="chip-row" role="group" aria-label="Valores sugeridos">
                  {[300, 400, 500, 600, 700, 800].map((value) => (
                    <button type="button" key={value} className={`chip-btn ${Number(targetKcal) === value ? 'selected' : ''}`} aria-pressed={Number(targetKcal) === value} onClick={() => setTargetKcal(value)}>{value}</button>
                  ))}
                </div>
              </div>

              <div className="suggest-grid-2">
                <div className="field">
                  <label htmlFor="meal-meal">Refeição</label>
                  <select id="meal-meal" value={meal} onChange={(event) => setMeal(event.target.value)}>
                    {MEALS.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="meal-style">Prioridade</label>
                  <select id="meal-style" value={style} onChange={(event) => setStyle(event.target.value)}>
                    {STYLES.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
                  </select>
                </div>
              </div>

              <fieldset className="suggest-fieldset">
                <legend>Tipo de sugestão</legend>
                <div className="option-grid three">
                  {MODES.map((item) => (
                    <button type="button" key={item.id} aria-pressed={mode === item.id} className={`option-card ${mode === item.id ? 'active' : ''}`} onClick={() => setMode(item.id)}>
                      <strong>{item.label}</strong>
                      <span>{item.description}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="suggest-pantry">
                <div className="suggest-pantry-head">
                  <div className="field-title"><label htmlFor="pantry">O que tenho em casa</label><small className="muted">Separe por vírgula. O Nutrix salva esta lista.</small></div>
                  <div className="segmented" role="group" aria-label="Como usar a lista">
                    <button type="button" aria-pressed={pantryMode === 'prefer'} className={pantryMode === 'prefer' ? 'active' : ''} onClick={() => setPantryMode('prefer')}>Priorizar</button>
                    <button type="button" aria-pressed={pantryMode === 'only'} className={pantryMode === 'only' ? 'active' : ''} onClick={() => setPantryMode('only')}>Só usar isso</button>
                  </div>
                </div>
                <textarea id="pantry" rows="2" value={pantryInput} onChange={(event) => setPantryInput(event.target.value)} placeholder="Por exemplo: arroz, frango, ovos, banana, aveia, queijo" />
                {pantry.length > 0 && (
                  <ul className="tag-list" aria-label="Ingredientes em casa">
                    {pantry.map((item) => (
                      <li key={normalizeName(item)}>
                        <button type="button" className="tag" onClick={() => removePantryItem(item)} aria-label={`Remover ${item}`}>{item}<Icon name="close" size={14} /></button>
                      </li>
                    ))}
                  </ul>
                )}
                {history.length > 0 && (
                  <div className="tag-list frequent">
                    <span className="muted">Adicionar dos frequentes:</span>
                    {history.slice(0, 6).map((item) => (
                      <button type="button" className="tag" key={normalizeName(item.name)} onClick={() => addPantryItem(item.name)}><Icon name="plus" size={14} />{item.name}</button>
                    ))}
                  </div>
                )}
              </div>

              <div className="field">
                <label htmlFor="meal-notes">Algo que você quer hoje? <small className="muted">(opcional)</small></label>
                <textarea id="meal-notes" rows="3" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Por exemplo: algo com frango, sem muita louça, algo doce" />
              </div>

              <button type="button" className="btn primary suggest-generate" onClick={generate} disabled={generating || loading}>
                {generating ? 'Gerando sugestões…' : 'Encontrar o que comer'}
              </button>
            </section>

            <aside className="card suggest-aside" aria-labelledby="h-aprende">
              <h2 id="h-aprende">O que o Nutrix já sabe</h2>
              <p className="muted">Seu histórico, o que você tem em casa e suas avaliações entram nas próximas sugestões.</p>
              <dl className="suggest-stats">
                <div><dd className="num">{preferences.liked.length}</dd><dt>curtidas</dt></div>
                <div><dd className="num">{preferences.disliked.length}</dd><dt>evitadas</dt></div>
                <div><dd className="num">{pantry.length}</dd><dt>em casa</dt></div>
              </dl>
              <ul className="suggest-history">
                {history.slice(0, 6).map((item) => (
                  <li key={normalizeName(item.name)}><span>{item.name}</span><small className="muted num">{item.count}x</small></li>
                ))}
              </ul>
              {!loading && history.length === 0 && <p className="muted suggest-history-empty">Ainda não há histórico suficiente. As sugestões continuam funcionando normalmente.</p>}
            </aside>
          </div>

          <section className="suggest-results" aria-labelledby="h-sugestoes" aria-live="polite">
            <div className="section-head">
              <h2 id="h-sugestoes">{suggestions.length ? `Perto de ${Number(targetKcal).toLocaleString('pt-BR')} kcal` : 'Sugestões'}</h2>
              {suggestions.length > 0 && <button type="button" className="btn" onClick={generate} disabled={generating}><Icon name="refresh" size={17} /> Gerar outras</button>}
            </div>

            {generating ? (
              <div className="suggest-loading" aria-hidden="true">{[0, 1, 2, 3].map((item) => <div key={item}><span /><i /><i /><i /></div>)}</div>
            ) : suggestions.length > 0 ? (
              <div className="suggest-cards">
                {suggestions.map((suggestion) => (
                  <SuggestionCard
                    key={suggestion.id}
                    suggestion={suggestion}
                    targetKcal={targetKcal}
                    preferenceStatus={getPreferenceStatus(suggestion)}
                    onPreference={rememberPreference}
                    swapPanel={swapPanel}
                    onRequestSwap={requestSwap}
                    onApplySwap={applySwap}
                    adding={addingId === suggestion.id}
                    onAdd={addSuggestion}
                    mealLabel={mealLabel}
                  />
                ))}
              </div>
            ) : (
              <div className="card empty-state">
                <strong>As sugestões vão aparecer aqui</strong>
                <small>Informe suas calorias e o que tem em casa. O Nutrix aprende seus gostos conforme você avalia.</small>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
