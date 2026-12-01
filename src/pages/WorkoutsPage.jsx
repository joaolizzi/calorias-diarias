import { useState } from 'react';
import ProfessionalHeader from '../components/ProfessionalHeader.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Icon from '../components/Icon.jsx';
import { ExercisePicker, ImportWorkoutModal, ExerciseCard, makeSet } from '../components/WorkoutParts.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { WORKOUT_PLAN_DAYS, emptyWorkoutPlan, mapImportedPlan } from '../lib/workouts.js';
import useWorkoutPlan from '../hooks/useWorkoutPlan.js';

export default function WorkoutsPage({ theme, setTheme }) {
  const { user } = useAuth();
  const {
    days, setDays, catalog, offline, loading, saving, savedAt, setSavedAt,
    error, setError, persist, addCustomExercise,
  } = useWorkoutPlan(user.id);
  const [activeDay, setActiveDay] = useState('monday');
  const [picker, setPicker] = useState(false);
  const [importer, setImporter] = useState(false);
  const [confirmClear, setConfirmClear] = useState(null); // 'day' | 'week' | null
  const [clearing, setClearing] = useState(false);

  const currentDay = days[activeDay] || emptyWorkoutPlan()[activeDay];
  const selectedIds = new Set(currentDay.exercises.map((e) => e.id));
  const volume = currentDay.exercises.reduce((total, exercise) => total + exercise.sets.reduce((sum, set) => sum + (Number(set.kg) || 0) * (Number(String(set.reps).replace(',', '.')) || 0), 0), 0);
  const totalSets = currentDay.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);

  const updateDay = (patch) => setDays((previous) => ({ ...previous, [activeDay]: { ...previous[activeDay], ...patch } }));
  const addExercise = (exercise) => {
    if (selectedIds.has(exercise.id)) return;
    updateDay({ exercises: [...currentDay.exercises, { ...exercise, notes: '', sets: [makeSet(), makeSet(), makeSet()] }] });
  };
  const createExercise = (data) => addExercise(addCustomExercise(data));
  const removeExercise = (index) => updateDay({ exercises: currentDay.exercises.filter((_, i) => i !== index) });
  const updateExercise = (index, next) => updateDay({ exercises: currentDay.exercises.map((exercise, i) => i === index ? next : exercise) });

  const importPlan = (importedDays, exerciseCatalog) => {
    setDays(mapImportedPlan(importedDays, exerciseCatalog));
    setActiveDay('monday'); setImporter(false); setSavedAt(null); setError('');
  };

  const save = () => persist();

  // Apaga o treino do dia selecionado ou a semana inteira e já salva.
  const clearWorkout = async () => {
    const scope = confirmClear;
    const empty = emptyWorkoutPlan();
    const next = scope === 'week' ? empty : { ...days, [activeDay]: empty[activeDay] };
    setClearing(true);
    const ok = await persist(next, 'Não foi possível apagar');
    setClearing(false);
    if (ok) {
      if (scope === 'week') setActiveDay('monday');
      setConfirmClear(null);
    }
  };

  const shell = (content) => (
    <div className="app-shell">
      <ProfessionalHeader theme={theme} setTheme={setTheme} />
      <main className="page" id="conteudo"><div className="page-inner">{content}</div></main>
    </div>
  );

  if (loading) return shell(<div className="route-loading">Carregando banco de exercícios e seus treinos…</div>);

  const dayLabel = WORKOUT_PLAN_DAYS.find((d) => d.id === activeDay)?.label;
  const dayHasWorkout = currentDay.exercises.length > 0 || Boolean(currentDay.name);
  const weekHasWorkout = WORKOUT_PLAN_DAYS.some((d) => days[d.id]?.exercises?.length > 0 || days[d.id]?.name);

  return (
    <div className="app-shell">
      <ProfessionalHeader theme={theme} setTheme={setTheme} />
      <main className="page" id="conteudo">
        <div className="page-inner">
          <header className="page-head">
            <div>
              <p className="page-date">Plano semanal</p>
              <h1>Treinos</h1>
            </div>
            <div className="page-head-actions">
              <button type="button" className="btn danger" onClick={() => setConfirmClear('week')} disabled={!weekHasWorkout}><Icon name="trash" size={17} /> Apagar semana</button>
              <button type="button" className="btn" onClick={() => setImporter(true)}><Icon name="sparkles" size={17} /> Importar treino</button>
              <button type="button" className="btn primary" onClick={save} disabled={saving}>{saving ? 'Salvando…' : 'Salvar semana'}</button>
            </div>
          </header>

          {error && <div className="card err" role="alert">{error}</div>}
          {offline && !error && <div className="card offline-note" role="status">Sem conexão: mostrando a última versão salva neste aparelho. Salve quando a internet voltar.</div>}
          {savedAt && <div className="workout-saved" role="status">Salvo às {savedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>}

          <div className="workout-day-tabs" role="group" aria-label="Dia da semana">
            {WORKOUT_PLAN_DAYS.map((day) => {
              const configured = days[day.id]?.exercises?.length > 0 || days[day.id]?.name;
              return (
                <button type="button" key={day.id} aria-pressed={activeDay === day.id} className={`workout-day-tab ${activeDay === day.id ? 'active' : ''}`} onClick={() => setActiveDay(day.id)}>
                  <strong>{day.label}</strong>
                  <span>{days[day.id]?.name || 'Sem treino'}{configured && ` · ${days[day.id].exercises.length}`}</span>
                </button>
              );
            })}
          </div>

          <section className="card workout-plan-editor" aria-labelledby="h-treino">
            <div className="workout-plan-heading">
              <div><p className="page-date">{dayLabel}</p><h2 id="h-treino">Configuração do treino</h2></div>
              <div className="page-head-actions">
                <button type="button" className="btn danger" onClick={() => setConfirmClear('day')} disabled={!dayHasWorkout}><Icon name="trash" size={17} /> Apagar treino</button>
                <button type="button" className="btn" onClick={() => setPicker(true)}><Icon name="plus" size={17} /> Adicionar exercício</button>
              </div>
            </div>
            <div className="workout-name-row">
              <div className="field"><label htmlFor="w-name">Nome do treino</label><input id="w-name" placeholder="Por exemplo: Push A, Peito e tríceps" value={currentDay.name} onChange={(e) => updateDay({ name: e.target.value })} /></div>
              <div className="field"><label htmlFor="w-rest">Descanso padrão</label><select id="w-rest" value={currentDay.restSeconds} onChange={(e) => updateDay({ restSeconds: Number(e.target.value) })}><option value={45}>45 s</option><option value={60}>60 s</option><option value={90}>90 s</option><option value={120}>120 s</option><option value={180}>180 s</option></select></div>
            </div>
          </section>

          <dl className="workout-summary">
            <div><dd className="num">{currentDay.exercises.length}</dd><dt>exercícios</dt></div>
            <div><dd className="num">{totalSets}</dd><dt>séries</dt></div>
            <div><dd className="num">{volume.toLocaleString('pt-BR')} kg</dd><dt>volume planejado</dt></div>
            <div><dd className="num">{currentDay.restSeconds} s</dd><dt>descanso padrão</dt></div>
          </dl>

          {currentDay.exercises.length === 0
            ? <div className="card empty-state"><p>Nenhum exercício neste dia. Use <strong>Adicionar exercício</strong> para montar o treino.</p></div>
            : currentDay.exercises.map((exercise, index) => <ExerciseCard key={`${exercise.id}-${index}`} exercise={exercise} index={index} onChange={(next) => updateExercise(index, next)} onRemove={() => removeExercise(index)} />)}
        </div>
      </main>
      {picker && <ExercisePicker catalog={catalog} selectedIds={selectedIds} onAdd={addExercise} onCreate={createExercise} onClose={() => setPicker(false)} />}
      {confirmClear && (
        <ConfirmDialog
          title={confirmClear === 'week' ? 'Apagar a semana inteira?' : `Apagar o treino de ${dayLabel}?`}
          message={confirmClear === 'week'
            ? 'Todos os treinos de segunda a domingo serão removidos. Você poderá montar ou importar um treino novo em seguida.'
            : `O nome e todos os exercícios de ${dayLabel} serão removidos. Os outros dias continuam como estão.`}
          confirmLabel={clearing ? 'Apagando…' : (confirmClear === 'week' ? 'Apagar semana' : 'Apagar treino')}
          busy={clearing}
          onConfirm={clearWorkout}
          onCancel={() => { if (!clearing) setConfirmClear(null); }}
        />
      )}
      {importer && <ImportWorkoutModal catalog={catalog} onImport={importPlan} onClose={() => setImporter(false)} />}
    </div>
  );
}
