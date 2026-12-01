import { useEffect, useMemo, useState } from 'react';
import { getFoodForDay, getProfile, getRecentFoodEntries } from '../lib/supabase.js';
import { lastNDays, today } from '../lib/dates.js';
import { buildHistoryProfile, emptyPreferences } from '../lib/mealSuggestions.js';
import { toast } from '../components/Toast.jsx';
import useLocalStorageState from './useLocalStorageState.js';

/** Perfil, registros de hoje e alimentos frequentes dos últimos 30 dias. */
export function useSuggestionContext(userId) {
  const [profile, setProfile] = useState(null);
  const [todayEntries, setTodayEntries] = useState([]);
  const [historyEntries, setHistoryEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const days = lastNDays(30);
    const day = today();
    Promise.all([getProfile(userId), getFoodForDay(userId, day), getRecentFoodEntries(userId, days[0], day)])
      .then(([profileData, currentFood, recentFood]) => {
        if (!active) return;
        setProfile(profileData);
        setTodayEntries(currentFood);
        setHistoryEntries(recentFood);
      })
      .catch((error) => toast(error?.message || 'Não foi possível carregar seu histórico', { type: 'error' }))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  const history = useMemo(() => buildHistoryProfile(historyEntries), [historyEntries]);
  const refreshToday = async () => setTodayEntries(await getFoodForDay(userId, today()));
  return { profile, todayEntries, history, loading, refreshToday };
}

/** O que a pessoa tem em casa (texto livre) e se deve usar só isso. Salvo por usuário. */
export function usePantry(userId) {
  const [pantryInput, setPantryInput] = useLocalStorageState(`nutrix-pantry:${userId}`, (raw) => raw || '');
  const [pantryMode, setPantryMode] = useLocalStorageState(`nutrix-pantry-mode:${userId}`, (raw) => (raw === 'only' ? 'only' : 'prefer'));
  return { pantryInput, setPantryInput, pantryMode, setPantryMode };
}

/** Sugestões curtidas / não curtidas. Salvo por usuário. */
export function useMealPreferences(userId) {
  return useLocalStorageState(
    `nutrix-meal-preferences:${userId}`,
    (raw) => {
      try {
        const saved = JSON.parse(raw || 'null');
        if (saved && Array.isArray(saved.liked) && Array.isArray(saved.disliked)) return saved;
      } catch {}
      return emptyPreferences();
    },
    (value) => JSON.stringify(value),
  );
}
