import { useCallback, useEffect, useMemo, useState } from 'react';
import { getProfile, getWaterForDay, getFoodForDay, getWaterRange, getFoodRange } from '../lib/supabase.js';
import { lastNDays } from '../lib/dates.js';
import { computeStreak, isKcalOnTarget, isWaterOnTarget, totalsByDay } from '../lib/streaks.js';

/**
 * Dados do Dashboard: perfil, registros do dia e sequências (streaks).
 * O histórico de 60 dias é buscado uma vez por usuário/dia; o total de hoje
 * sai dos registros já carregados, então registrar algo não refaz a busca.
 */
export default function useDashboardData(userId, day) {
  const [profile, setProfile] = useState(null);
  const [waterEntries, setWaterEntries] = useState([]);
  const [foodEntries, setFoodEntries] = useState([]);
  const [pastTotals, setPastTotals] = useState({ water: {}, kcal: {} });

  const reloadProfile = useCallback(async () => {
    try { setProfile(await getProfile(userId)); } catch (e) { console.warn('getProfile falhou:', e?.message); }
  }, [userId]);

  const reloadToday = useCallback(async () => {
    try {
      const [water, food] = await Promise.all([getWaterForDay(userId, day), getFoodForDay(userId, day)]);
      setWaterEntries(water);
      setFoodEntries(food);
    } catch (e) { console.warn('reloadToday falhou:', e?.message); }
  }, [userId, day]);

  useEffect(() => { reloadProfile(); reloadToday(); }, [reloadProfile, reloadToday]);

  useEffect(() => {
    let active = true;
    const days = lastNDays(60);
    const yesterday = days[days.length - 2];
    Promise.all([getWaterRange(userId, days[0], yesterday), getFoodRange(userId, days[0], yesterday)])
      .then(([water, food]) => { if (active) setPastTotals({ water: totalsByDay(water, 'ml'), kcal: totalsByDay(food, 'kcal') }); })
      .catch((e) => console.warn('histórico de sequência falhou:', e?.message));
    return () => { active = false; };
  }, [userId, day]);

  const kcalGoal = profile?.daily_kcal_goal || 2000;
  const waterGoal = profile?.daily_water_goal_ml || 2000;
  const waterConsumed = waterEntries.reduce((sum, entry) => sum + Number(entry.ml || 0), 0);
  const kcalConsumed = foodEntries.reduce((sum, entry) => sum + Number(entry.kcal || 0), 0);

  const streaks = useMemo(() => {
    const days = lastNDays(60);
    const water = { ...pastTotals.water, [day]: waterConsumed };
    const kcal = { ...pastTotals.kcal, [day]: kcalConsumed };
    const objective = profile?.goal;
    const waterHit = (d) => isWaterOnTarget(water[d], waterGoal);
    const kcalHit = (d) => isKcalOnTarget(kcal[d], kcalGoal, objective);
    const w = computeStreak(days, waterHit);
    const k = computeStreak(days, kcalHit);
    const both = computeStreak(days, (d) => waterHit(d) && kcalHit(d));
    return { waterStreak: w.count, kcalStreak: k.count, streak: both.count, streakTodayDone: both.todayDone };
  }, [pastTotals, day, waterConsumed, kcalConsumed, waterGoal, kcalGoal, profile?.goal]);

  return {
    profile, waterEntries, foodEntries, reloadProfile, reloadToday,
    kcalGoal, waterGoal, waterConsumed, kcalConsumed, ...streaks,
  };
}
