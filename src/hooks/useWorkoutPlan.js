import { useEffect, useState } from 'react';
import { buildExerciseCatalog, createCustomExercise, emptyWorkoutPlan, loadWorkoutData, saveWorkoutPlan } from '../lib/workouts.js';

const clone = (value) => JSON.parse(JSON.stringify(value));

/**
 * Plano semanal de treino do usuário: carrega do Supabase (ou cache offline),
 * guarda exercícios personalizados e salva.
 */
export default function useWorkoutPlan(userId) {
  const [days, setDays] = useState(emptyWorkoutPlan);
  const [catalog, setCatalog] = useState([]);
  const [customExercises, setCustomExercises] = useState([]);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    loadWorkoutData(userId)
      .then(({ plan, customExercises: custom, offline: isOffline }) => {
        if (!active) return;
        setCustomExercises(custom);
        setCatalog(buildExerciseCatalog(custom));
        setDays(plan);
        setOffline(isOffline);
      })
      .catch((e) => { if (active) setError(`Não foi possível carregar seus treinos: ${e?.message || 'erro no Supabase'}`); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  /** Salva `nextDays` (ou o estado atual). Retorna true se deu certo. */
  const persist = async (nextDays = days, failurePrefix = 'Não foi possível salvar') => {
    setSaving(true); setError('');
    try {
      await saveWorkoutPlan(userId, clone(nextDays), customExercises);
      setDays(nextDays);
      setSavedAt(new Date());
      setOffline(false);
      return true;
    } catch (e) {
      setError(`${failurePrefix}: ${e?.message || 'verifique o Supabase.'}`);
      return false;
    } finally { setSaving(false); }
  };

  const addCustomExercise = (data) => {
    const exercise = createCustomExercise(data);
    setCustomExercises((previous) => [exercise, ...previous]);
    setCatalog((previous) => [exercise, ...previous]);
    setSavedAt(null);
    return exercise;
  };

  return { days, setDays, catalog, offline, loading, saving, savedAt, setSavedAt, error, setError, persist, addCustomExercise };
}
