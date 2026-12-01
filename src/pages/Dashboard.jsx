import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { today } from '../lib/dates.js';
import { prefetchTBCA } from '../lib/foods.js';
import { macroGoalsFromProfile, sumMacros } from '../lib/macros.js';
import { currentMeal as suggestedMeal } from '../lib/mealSuggestions.js';
import { buildDailyReport, downloadTextFile } from '../lib/dailyReport.js';
import useDashboardData from '../hooks/useDashboardData.js';
import ProfessionalHeader from '../components/ProfessionalHeader.jsx';
import ProgressCard from '../components/ProgressCard.jsx';
import WaterTracker from '../components/WaterTracker.jsx';
import GoalsSettings from '../components/GoalsSettings.jsx';
import HistoryChart from '../components/HistoryChart.jsx';
import DailyInsight from '../components/DailyInsight.jsx';
import Icon from '../components/Icon.jsx';
import { MacroRows, MealAccordion } from '../components/DashboardParts.jsx';

const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'];
const VALID_PANELS = new Set(['meals', 'insights', 'history']);
const PANEL_TITLES = { meals: 'Hoje', insights: 'Metas', history: 'Histórico' };

function longDateLabel(day) {
  const d = new Date(`${day}T00:00:00`);
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function Dashboard({ theme, setTheme }) {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const day = today();
  const {
    profile, waterEntries, foodEntries, reloadProfile, reloadToday,
    kcalGoal, waterGoal, waterConsumed, kcalConsumed,
    waterStreak, kcalStreak, streak, streakTodayDone,
  } = useDashboardData(user.id, day);
  const requestedPanel = searchParams.get('panel');
  const [activePanel, setActivePanel] = useState(() => VALID_PANELS.has(requestedPanel) ? requestedPanel : 'meals');
  const [activeMeal, setActiveMeal] = useState(() => suggestedMeal());
  const toggleMeal = (meal) => setActiveMeal((current) => (current === meal ? null : meal));

  useEffect(() => { prefetchTBCA(); }, []);
  useEffect(() => { const panel = searchParams.get('panel'); setActivePanel(VALID_PANELS.has(panel) ? panel : 'meals'); }, [searchParams]);
  useEffect(() => {
    const focus = searchParams.get('focus');
    if ((focus === 'register' || focus === 'ai') && activePanel === 'meals') setActiveMeal((current) => current || suggestedMeal());
    if (focus === 'register' && activePanel === 'meals') { const timer = window.setTimeout(() => document.querySelector('.active-meal-panel input')?.focus(), 120); return () => window.clearTimeout(timer); }
    if (focus === 'water') { const timer = window.setTimeout(() => document.querySelector('.dashboard-vitals-water .progress-card-water')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120); return () => window.clearTimeout(timer); }
    return undefined;
  }, [activePanel, searchParams]);

  const macroGoals = macroGoalsFromProfile(profile);
  const macroTotals = sumMacros(foodEntries);
  const mealsLogged = MEALS.filter((meal) => foodEntries.some((entry) => entry.meal === meal)).length;
  const focusAction = searchParams.get('focus') === 'ai' ? 'natural' : null;

  const downloadDailyReport = () => {
    const content = buildDailyReport({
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
    });
    downloadTextFile(`nutrix-relatorio-${day}.txt`, content);
  };

  const streakLabel = streak > 0
    ? `${streak} ${streak === 1 ? 'dia seguido' : 'dias seguidos'} na meta${streakTodayDone ? '' : ' · complete hoje'}`
    : 'Sequência: comece hoje';
  const title = PANEL_TITLES[activePanel] || 'Hoje';

  return (
    <div className="app-shell">
      <ProfessionalHeader theme={theme} setTheme={setTheme} />
      <main className="page" id="conteudo">
        <div className="page-inner">
          <header className="page-head">
            <div>
              <p className="page-date">{longDateLabel(day)}</p>
              <h1>{title}</h1>
            </div>
            {activePanel === 'meals' && (
              <div className="page-head-actions">
                <span className={`streak-pill ${streak > 0 ? 'on' : ''}`} title={`Água: ${waterStreak} dia(s) · Calorias: ${kcalStreak} dia(s). Conta o dia quando a água bate a meta e as calorias ficam na faixa do seu objetivo.`}>
                  <Icon name="check" size={16} />
                  {streakLabel}
                </span>
                <button type="button" className="btn" onClick={downloadDailyReport} title="Baixar o relatório do dia em TXT">
                  <Icon name="download" size={17} />
                  Relatório do dia
                </button>
              </div>
            )}
          </header>

          {activePanel === 'meals' && (
            <>
              <div className="vitals-grid">
                <div className="vitals-left">
                  <ProgressCard title="Calorias" unit="kcal" consumed={kcalConsumed} goal={kcalGoal} variant="food">
                    <MacroRows totals={macroTotals} goals={macroGoals} />
                  </ProgressCard>
                </div>
                <div className="dashboard-vitals-water vitals-right">
                  <ProgressCard title="Água" unit="ml" consumed={waterConsumed} goal={waterGoal} variant="water">
                    <WaterTracker entries={waterEntries} onChange={reloadToday} />
                  </ProgressCard>
                </div>
              </div>

              <section className="meals-section" aria-labelledby="h-refeicoes">
                <div className="section-head">
                  <h2 id="h-refeicoes">Refeições</h2>
                  <span className="muted">{mealsLogged} de {MEALS.length} registradas</span>
                </div>
                <MealAccordion meals={MEALS} openMeal={activeMeal} onToggle={toggleMeal} foodEntries={foodEntries} onChange={reloadToday} focusAction={focusAction} dayKcal={kcalConsumed} kcalGoal={kcalGoal} />
              </section>
            </>
          )}

          {activePanel === 'insights' && (
            <div className="goals-grid">
              <GoalsSettings profile={profile} onSaved={reloadProfile} />
              <DailyInsight foodEntries={foodEntries} waterEntries={waterEntries} kcalGoal={kcalGoal} waterGoal={waterGoal} />
            </div>
          )}

          {activePanel === 'history' && <HistoryChart profile={profile} />}
        </div>
      </main>
    </div>
  );
}
