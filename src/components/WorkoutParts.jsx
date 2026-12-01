// Componentes da página de Treinos: escolha de exercício, importação e card de exercício.
import { useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import Icon from './Icon.jsx';
import { supabase } from '../lib/supabase.js';
import { findExerciseByName } from '../lib/workouts.js';
import { parseWorkoutText } from '../lib/workoutParser.js';

export const makeSet = (source = {}) => ({ kg: source.kg ?? '', reps: source.reps ?? '', done: Boolean(source.done) });
export const clone = (value) => JSON.parse(JSON.stringify(value));
export const prepareWorkoutText = (value) => String(value || '')
  .replace(/\r\n?/g, '\n')
  .replace(/[•●▪◦]/g, '-')
  .replace(/\t+/g, ' ')
  .replace(/[ ]{2,}/g, ' ')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line)
  .join('\n')
  .slice(0, 30000);

const EQUIPMENT_OPTIONS = ['Máquina', 'Polia', 'Barra', 'Barra W', 'Halteres', 'Smith', 'Kettlebell', 'Anilha', 'Elástico', 'TRX', 'Peso corporal', 'Barra fixa', 'Paralelas', 'Aparelho de cardio', 'Diversos'];

export function CustomExerciseForm({ initialName, muscles, catalog, onCreate, onCancel }) {
  const [name, setName] = useState(initialName);
  const [muscle, setMuscle] = useState(muscles[0] || 'Geral');
  const [equipment, setEquipment] = useState('Máquina');
  const [error, setError] = useState('');

  const submit = (event) => {
    event.preventDefault();
    const clean = name.trim();
    if (clean.length < 2) { setError('Digite o nome do exercício.'); return; }
    if (findExerciseByName(catalog, clean)) { setError('Esse exercício já existe na lista. Use a busca para encontrá-lo.'); return; }
    onCreate({ name: clean, muscle, equipment });
  };

  return (
    <form className="custom-exercise-form card" onSubmit={submit}>
      <h3>Criar exercício</h3>
      <div className="field"><label htmlFor="cx-name">Nome</label><input id="cx-name" autoFocus maxLength={80} placeholder="Por exemplo: Remada articulada unilateral" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} /></div>
      <div className="custom-exercise-row">
        <div className="field"><label htmlFor="cx-muscle">Músculo</label><select id="cx-muscle" value={muscle} onChange={(e) => setMuscle(e.target.value)}>{muscles.map((m) => <option key={m}>{m}</option>)}</select></div>
        <div className="field"><label htmlFor="cx-equip">Equipamento</label><select id="cx-equip" value={equipment} onChange={(e) => setEquipment(e.target.value)}>{EQUIPMENT_OPTIONS.map((eq) => <option key={eq}>{eq}</option>)}</select></div>
      </div>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="actions">
        <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="btn primary"><Icon name="plus" size={16} /> Criar e adicionar</button>
      </div>
    </form>
  );
}

export function ExercisePicker({ catalog, selectedIds, onAdd, onCreate, onClose }) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('Todos');
  const [creating, setCreating] = useState(false);
  const muscleList = useMemo(() => Array.from(new Set(catalog.map((e) => e.muscle).filter(Boolean))).sort(), [catalog]);
  const muscles = useMemo(() => ['Todos', ...muscleList], [muscleList]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((e) => (!q || `${e.name} ${e.muscle} ${e.equipment}`.toLowerCase().includes(q)) && (muscle === 'Todos' || e.muscle === muscle));
  }, [catalog, muscle, query]);

  return (
    <Modal title="Escolha os exercícios" onClose={onClose} className="exercise-picker-modal">
      <p className="modal-sub">Pesquise por nome ou músculo. Não achou? Crie o seu.</p>
      {creating ? (
        <CustomExerciseForm
          initialName={query.trim()}
          muscles={muscle !== 'Todos' ? [muscle, ...muscleList.filter((m) => m !== muscle)] : muscleList}
          catalog={catalog}
          onCreate={(data) => { onCreate(data); setCreating(false); setQuery(''); }}
          onCancel={() => setCreating(false)}
        />
      ) : (
        <button type="button" className="btn ghost create-exercise-btn" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> Criar exercício que não está na lista</button>
      )}
      <div className="exercise-picker-filters">
        <label className="sr-only" htmlFor="ex-q">Buscar exercício</label>
        <input id="ex-q" placeholder="Por exemplo: supino, tríceps, costas" value={query} onChange={(e) => setQuery(e.target.value)} />
        <label className="sr-only" htmlFor="ex-m">Grupo muscular</label>
        <select id="ex-m" value={muscle} onChange={(e) => setMuscle(e.target.value)}>{muscles.map((m) => <option key={m}>{m}</option>)}</select>
      </div>
      <div className="exercise-picker-grid">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <p>Nenhum exercício encontrado{query.trim() ? <> para <strong>{query.trim()}</strong></> : ''}.</p>
            {!creating && <button type="button" className="btn primary" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> Criar {query.trim() ? `"${query.trim()}"` : 'exercício'}</button>}
          </div>
        ) : filtered.map((exercise) => {
          const selected = selectedIds.has(exercise.id);
          return (
            <button type="button" className={`exercise-option ${selected ? 'selected' : ''}`} key={exercise.id} onClick={() => onAdd(exercise)} aria-pressed={selected}>
              <span className="exercise-option-name">{exercise.name}</span>
              <span className="muted">{exercise.muscle} · {exercise.equipment}{exercise.custom ? ' · criado por você' : ''}</span>
              {selected && <strong className="exercise-added"><Icon name="check" size={14} /> Adicionado</strong>}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

export function ImportWorkoutModal({ catalog, onImport, onClose }) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [importImage, setImportImage] = useState(null);

  const resizeImage = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        resolve({ mimeType: 'image/jpeg', data: dataUrl.split(',')[1] });
      };
      image.onerror = () => reject(new Error('Imagem inválida.'));
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  const handleFile = async (file) => {
    if (!file) return;
    setFileName(file.name);
    setError('');
    if (file.type.startsWith('image/')) {
      try { setText(''); setImportImage(await resizeImage(file)); } catch (e) { setImportImage(null); setError(e.message); }
      return;
    }
    try {
      const content = await file.text();
      setText(prepareWorkoutText(content));
      setImportImage(null);
    } catch { setError('Não foi possível ler o arquivo. Use TXT ou JSON.'); }
  };

  const submit = async () => {
    setBusy(true); setError('');
    try {
      // Texto no formato "SEGUNDA - PUSH / 1. Exercício - 3 x 8-12" é lido direto, sem IA.
      if (!importImage) {
        const local = parseWorkoutText(text);
        if (local) { onImport(local, catalog); return; }
      }
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error('Sessão expirada. Entre novamente no aplicativo.');
      const body = { intent: 'workout_import', text: prepareWorkoutText(text) };
      if (importImage) body.image = importImage;
      const response = await fetch('/api/gemini', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) throw new Error(payload.error || 'Não foi possível interpretar o treino.');
      onImport(payload.data, catalog);
    } catch (e) {
      setError(e?.message || 'Falha ao importar treino.');
    } finally { setBusy(false); }
  };

  return (
    <Modal title="Importar treino" onClose={() => { if (!busy) onClose(); }} className="import-workout-modal">
      <p className="modal-sub">Cole o texto ou envie uma foto do treino. A IA organiza os dias automaticamente.</p>
      <label className="import-file-drop">
        <input type="file" accept="image/*,.txt,.json" onChange={(e) => handleFile(e.target.files?.[0])} />
        <Icon name="upload" size={22} />
        <strong>Importar arquivo ou foto</strong>
        <span>{fileName || 'PNG, JPG, TXT ou JSON'}</span>
      </label>
      <div className="field">
        <label htmlFor="imp-text">Ou cole o treino</label>
        <textarea id="imp-text" className="import-textarea" rows={8} placeholder={`Exemplo:\nSEGUNDA — Push A\nVoador 3x10\nSupino inclinado máquina 3x8-12\nTríceps máquina 3x10 — descanso 90s\n\nTERÇA — Pull A\nPuxada alta 3x10`} value={text} onChange={(e) => { setText(e.target.value); setImportImage(null); }} />
      </div>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="actions">
        <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancelar</button>
        <button type="button" className="btn primary" onClick={submit} disabled={busy || (!text.trim() && !importImage)}>{busy ? 'Lendo treino…' : 'Importar e organizar'}</button>
      </div>
    </Modal>
  );
}

export function ExerciseCard({ exercise, index, onChange, onRemove }) {
  const updateSet = (setIndex, patch) => onChange({ ...exercise, sets: exercise.sets.map((set, i) => i === setIndex ? { ...set, ...patch } : set) });
  const addSet = () => onChange({ ...exercise, sets: [...exercise.sets, makeSet()] });
  return (
    <section className="card workout-card" aria-label={exercise.name}>
      <div className="workout-card-head">
        <div className="exercise-title-wrap">
          <span className="exercise-order num">{index + 1}</span>
          <div><h2>{exercise.name}</h2><span className="muted">{exercise.muscle} · {exercise.equipment}</span></div>
        </div>
        <button type="button" className="icon-btn" onClick={onRemove} title="Remover exercício" aria-label={`Remover ${exercise.name}`}><Icon name="trash" size={18} /></button>
      </div>
      <div className="workout-set-labels" aria-hidden="true"><span>Série</span><span>kg</span><span>reps</span><span /></div>
      {exercise.sets.map((set, setIndex) => (
        <div className={`workout-set ${set.done ? 'done' : ''}`} key={setIndex}>
          <span className="set-number num">{setIndex + 1}</span>
          <input inputMode="decimal" placeholder="0" value={set.kg} onChange={(e) => updateSet(setIndex, { kg: e.target.value })} aria-label={`Carga da série ${setIndex + 1} em quilos`} />
          <input inputMode="text" placeholder="8-12" value={set.reps} onChange={(e) => updateSet(setIndex, { reps: e.target.value })} aria-label={`Repetições da série ${setIndex + 1}`} />
          <button type="button" className={`set-check ${set.done ? 'on' : ''}`} onClick={() => updateSet(setIndex, { done: !set.done })} aria-pressed={set.done} aria-label={`Série ${setIndex + 1} concluída`}>
            {set.done ? <Icon name="check" size={18} /> : null}
          </button>
        </div>
      ))}
      <div className="exercise-footer-row">
        <button type="button" className="btn ghost add-set" onClick={addSet}><Icon name="plus" size={16} /> Adicionar série</button>
        <label className="notes-field"><span>Observação <small className="muted">(opcional)</small></span><textarea rows="2" placeholder="Por exemplo: última série até a falha, controlar a descida" value={exercise.notes || ''} onChange={(e) => onChange({ ...exercise, notes: e.target.value })} /></label>
      </div>
    </section>
  );
}

