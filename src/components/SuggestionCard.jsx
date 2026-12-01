import Icon from './Icon.jsx';
import { TYPE_LABELS, kcalDistance } from '../lib/mealSuggestions.js';

/** Card de uma sugestão de refeição: macros, feedback, trocas de ingrediente e botão de registrar. */
export default function SuggestionCard({
  suggestion, targetKcal, preferenceStatus, onPreference, swapPanel, onRequestSwap, onApplySwap, adding, onAdd, mealLabel,
}) {
  return (
    <article className="card suggest-card">
      <div className="suggest-card-top">
        <span className="pill">{TYPE_LABELS[suggestion.type] || 'Sugestão'}</span>
        <span className="muted num">{suggestion.prepMinutes} min</span>
      </div>
      <h3>{suggestion.name}</h3>
      <p className="muted">{suggestion.description}</p>

      <div className="suggest-kcal">
        <strong className="num">{Math.round(suggestion.kcal)} <small>kcal</small></strong>
        <span className="muted num">{kcalDistance(suggestion.kcal, Number(targetKcal))}</span>
      </div>
      <div className="suggest-macros num">
        <span><b>{Math.round(suggestion.protein)} g</b> proteína</span>
        <span><b>{Math.round(suggestion.carbs)} g</b> carboidratos</span>
        <span><b>{Math.round(suggestion.fat)} g</b> gorduras</span>
      </div>

      {suggestion.reason && <p className="suggest-reason">{suggestion.reason}</p>}

      <div className="feedback-row">
        <span className="muted">Combina com você?</span>
        <div>
          <button type="button" className={`icon-btn ${preferenceStatus === 'liked' ? 'on' : ''}`} aria-pressed={preferenceStatus === 'liked'} onClick={() => onPreference(suggestion, 'liked')} aria-label={`Gostei de ${suggestion.name}`} title="Gostei"><Icon name="thumb-up" size={18} /></button>
          <button type="button" className={`icon-btn ${preferenceStatus === 'disliked' ? 'on' : ''}`} aria-pressed={preferenceStatus === 'disliked'} onClick={() => onPreference(suggestion, 'disliked')} aria-label={`Não gostei de ${suggestion.name}`} title="Não gostei"><Icon name="thumb-down" size={18} /></button>
        </div>
      </div>

      <details className="suggest-details">
        <summary>Ver ingredientes, trocas e preparo</summary>
        <ul className="ingredient-list">
          {suggestion.ingredients.map((ingredient, index) => {
            const swapKey = `${suggestion.id}:${index}`;
            const opened = swapPanel.key === swapKey;
            return (
              <li key={`${ingredient.name}-${index}`}>
                <div className="ingredient-row">
                  <span>{ingredient.name}</span>
                  <span className="muted num">{ingredient.grams} g · {Math.round(ingredient.kcal)} kcal</span>
                  <button type="button" className="btn-link" onClick={() => onRequestSwap(suggestion, ingredient, index)} aria-expanded={opened}>Trocar</button>
                </div>
                {opened && (
                  <div className="swap-panel">
                    {swapPanel.loading ? (
                      <span className="muted">Buscando opções com calorias parecidas…</span>
                    ) : swapPanel.options.length ? (
                      swapPanel.options.map((option) => (
                        <button type="button" key={option.id} onClick={() => onApplySwap(suggestion.id, index, option)}>
                          <span><strong>{option.name}</strong><small className="num">{option.grams} g · {option.kcal} kcal</small></span>
                          <em>{option.reason || 'Calorias semelhantes'}</em>
                        </button>
                      ))
                    ) : <span className="muted">Nenhuma troca encontrada.</span>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {suggestion.steps?.length > 0 && <ol className="steps">{suggestion.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>}
        {suggestion.sourceUrl && <a className="source-link" href={suggestion.sourceUrl} target="_blank" rel="noreferrer">Ver receita que inspirou esta sugestão <Icon name="external" size={14} /></a>}
      </details>

      <button type="button" className="btn primary" onClick={() => onAdd(suggestion)} disabled={adding}>
        {adding ? 'Registrando…' : `Adicionar ao ${mealLabel.toLowerCase()}`}
      </button>
    </article>
  );
}
