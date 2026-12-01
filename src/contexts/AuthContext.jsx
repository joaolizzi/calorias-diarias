import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, ensureProfile } from '../lib/supabase.js';
import { clearWorkoutCache } from '../lib/workoutCache.js';
import { setMonitoringUser } from '../lib/monitoring.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // true quando o usuário chegou pelo link de "esqueci minha senha".
  const [recoveringPassword, setRecoveringPassword] = useState(false);

  useEffect(() => { setMonitoringUser(user?.id || null); }, [user?.id]);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!active) return;
      if (session?.user) {
        setUser(session.user);
        try {
          await ensureProfile(session.user.id);
        } catch (e) {
          // ignora — perfil pode não existir se tabela ainda não foi criada
          // eslint-disable-next-line no-console
          console.warn('ensureProfile falhou:', e?.message);
        }
      }
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecoveringPassword(true);
      const u = session?.user || null;
      setUser(u);
      if (u) {
        try { await ensureProfile(u.id); } catch {}
      }
    });

    return () => {
      active = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  const value = {
    user,
    loading,
    isAnonymous: Boolean(user?.is_anonymous),
    recoveringPassword,
    finishPasswordRecovery: () => setRecoveringPassword(false),
    requestPasswordReset: async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` });
      if (error) throw error;
    },
    updatePassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
    // Conta de visitante -> conta com e-mail (mantém o mesmo id e todos os dados).
    // Retorna { needsConfirmation } quando o Supabase exige confirmar o e-mail antes.
    upgradeAnonymousAccount: async (email, password) => {
      const { data, error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${window.location.origin}/` });
      if (error) throw error;
      const confirmed = data?.user?.email && data.user.email.toLowerCase() === email.toLowerCase() && data.user.email_confirmed_at;
      if (!confirmed) return { needsConfirmation: true };
      const { error: passwordError } = await supabase.auth.updateUser({ password });
      if (passwordError) throw passwordError;
      const { data: fresh } = await supabase.auth.getUser();
      if (fresh?.user) setUser(fresh.user);
      return { needsConfirmation: false };
    },
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    signUp: async (email, password) => {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
    },
    signInAnonymously: async () => {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
    },
    signOut: async () => {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      clearWorkoutCache();
    },
  };

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);