import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext.jsx';
import { getProfile } from './lib/supabase.js';
import AuthGate from './components/AuthGate.jsx';
import Toast from './components/Toast.jsx';
import PasswordRecovery from './components/PasswordRecovery.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Dashboard from './pages/Dashboard.jsx';

// Dashboard fica no bundle principal (rota inicial). As demais carregam sob demanda.
const GoalPage = lazy(() => import('./pages/GoalPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const WorkoutsPage = lazy(() => import('./pages/WorkoutsPage.jsx'));
const MealSuggestionsPage = lazy(() => import('./pages/MealSuggestionsPage.jsx'));

const THEME_KEY = 'nutrix-theme';
const ACCENT_KEY = 'nutrix-accent';
const PRESET_KEY = 'nutrix-preset';

function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return ['light', 'dark', 'system'].includes(saved) ? saved : 'dark';
  });
  const [accent, setAccent] = useState(() => localStorage.getItem(ACCENT_KEY) || 'green');
  const [preset, setPreset] = useState(() => localStorage.getItem(PRESET_KEY) || 'graphite');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.accent = accent;
    document.documentElement.dataset.preset = preset;
    localStorage.setItem(THEME_KEY, theme);
    localStorage.setItem(ACCENT_KEY, accent);
    localStorage.setItem(PRESET_KEY, preset);
  }, [theme, accent, preset]);

  return children({ theme, accent, preset, setTheme, setAccent, setPreset });
}

function ProtectedRoute({ children }) {
  const { user, loading, recoveringPassword } = useAuth();
  if (loading) return <div className="route-loading">Carregando…</div>;
  if (!user) return <AuthGate />;
  return <>{children}{recoveringPassword && <PasswordRecovery />}</>;
}

function ProfileGate({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    let active = true;
    if (location.pathname === '/admin') {
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    getProfile(user.id)
      .then((profile) => { if (active) setComplete(Boolean(profile?.onboarding_complete)); })
      .catch(() => { if (active) setComplete(false); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.id, location.pathname]);

  if (location.pathname === '/admin') return children;
  if (loading) return <div className="route-loading">Preparando seu plano…</div>;
  if (!complete && location.pathname !== '/goal') return <Navigate to="/goal" replace />;
  return children;
}

// Erro numa página não derruba o app inteiro; trocar de rota limpa o erro.
function RouteErrorBoundary({ children }) {
  const location = useLocation();
  return <ErrorBoundary area="route" resetKey={`${location.pathname}${location.search}`}>{children}</ErrorBoundary>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ThemeProvider>
          {({ theme, accent, preset, setTheme, setAccent, setPreset }) => {
            const appearanceProps = { theme, accent, preset, setTheme, setAccent, setPreset };
            return (
              <>
                <Toast />
                <RouteErrorBoundary>
                <Suspense fallback={<div className="route-loading">Carregando…</div>}>
                <Routes>
                  <Route path="/" element={<ProtectedRoute><ProfileGate><Dashboard {...appearanceProps} /></ProfileGate></ProtectedRoute>} />
                  <Route path="/goal" element={<ProtectedRoute><ProfileGate><GoalPage {...appearanceProps} /></ProfileGate></ProtectedRoute>} />
                  <Route path="/treinos" element={<ProtectedRoute><ProfileGate><WorkoutsPage {...appearanceProps} /></ProfileGate></ProtectedRoute>} />
                  <Route path="/sugestoes" element={<ProtectedRoute><ProfileGate><MealSuggestionsPage {...appearanceProps} /></ProfileGate></ProtectedRoute>} />
                  <Route path="/admin" element={<ProtectedRoute><ProfileGate><AdminPage {...appearanceProps} /></ProfileGate></ProtectedRoute>} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
                </Suspense>
                </RouteErrorBoundary>
              </>
            );
          }}
        </ThemeProvider>
      </BrowserRouter>
    </AuthProvider>
  );
}
