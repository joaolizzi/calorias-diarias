import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import NutrixLogo from './NutrixLogo.jsx';

// Mensagens comuns do Supabase Auth em português.
function translateAuthError(message = '') {
  if (/invalid login credentials/i.test(message)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(message)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (/user already registered/i.test(message)) return 'Esse e-mail já tem conta. Entre ou use "Esqueci minha senha".';
  if (/rate limit|too many/i.test(message)) return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
  if (/password should be at least/i.test(message)) return 'A senha precisa ter pelo menos 6 caracteres.';
  return message;
}

const TITLES = { login: 'Entre na sua conta', signup: 'Crie sua conta', forgot: 'Recuperar senha' };

export default function AuthGate() {
  const { signIn, signUp, signInAnonymously, requestPasswordReset } = useAuth();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const switchMode = (next) => { setMode(next); setErr(''); setInfo(''); };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    setInfo('');
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(email.trim());
        setInfo(`Se existir uma conta com ${email.trim()}, enviamos um link para criar uma nova senha. Confira também o spam.`);
      } else if (mode === 'login') await signIn(email, password);
      else await signUp(email, password);
    } catch (e) {
      setErr(translateAuthError(e?.message) || 'Falha ao autenticar');
    } finally {
      setBusy(false);
    }
  };

  const enterAsGuest = async () => {
    setErr('');
    setGuestBusy(true);
    try {
      await signInAnonymously();
    } catch (e) {
      setErr(e?.message || 'Não foi possível entrar como visitante');
    } finally {
      setGuestBusy(false);
    }
  };

  return (
    <main className="auth-shell">
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-brand">
          <NutrixLogo className="brand-mark" size={36} decorative />
          <span className="brand-name">Nutrix<span className="brand-dot">.</span></span>
        </div>

        <div className="auth-copy">
          <h1 id="auth-title">{TITLES[mode]}</h1>
          <p>{mode === 'forgot' ? 'Informe seu e-mail e enviaremos um link para criar uma nova senha.' : 'Acompanhe calorias, água, refeições e treinos em um só lugar.'}</p>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="seu@email.com" />
          </div>

          {mode !== 'forgot' && (
            <div className="field">
              <label htmlFor="password">Senha</label>
              <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Mínimo de 6 caracteres" />
              {mode === 'login' && (
                <button type="button" className="auth-forgot" onClick={() => switchMode('forgot')}>Esqueci minha senha</button>
              )}
            </div>
          )}

          {err && <div className="err" role="alert">{err}</div>}
          {info && <div className="auth-info" role="status">{info}</div>}

          <button className="btn primary auth-submit" type="submit" disabled={busy || guestBusy}>
            {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}
          </button>
        </form>

        <p className="auth-toggle">
          {mode === 'login' ? (
            <>Ainda não tem conta? <button type="button" onClick={() => switchMode('signup')}>Criar conta</button></>
          ) : mode === 'signup' ? (
            <>Já tem conta? <button type="button" onClick={() => switchMode('login')}>Entrar</button></>
          ) : (
            <>Lembrou a senha? <button type="button" onClick={() => switchMode('login')}>Voltar para entrar</button></>
          )}
        </p>

        <div className="auth-divider" role="separator"><span>ou</span></div>

        <button className="btn auth-submit" type="button" onClick={enterAsGuest} disabled={busy || guestBusy}>
          {guestBusy ? 'Entrando…' : 'Testar sem criar conta'}
        </button>
        <p className="auth-footnote">Entre como visitante para explorar o app sem informar email ou senha.</p>

        {mode === 'signup' && (
          <p className="auth-footnote">Se a confirmação por email estiver habilitada, verifique sua caixa de entrada após o cadastro.</p>
        )}
      </section>

      <aside className="auth-aside" aria-label="Como o Nutrix mostra seus números">
        <h2>Cada número mostra de onde veio.</h2>
        <p>Alimentos de tabelas e rótulos têm contorno sólido. Quando a IA estima uma quantidade ou um valor, o contorno é tracejado e você pode ajustar antes de registrar.</p>
        <ul className="auth-legend">
          <li><span className="source-chip">TBCA</span><span>Valor de tabela de composição de alimentos</span></li>
          <li><span className="source-chip estimate">Estimativa IA</span><span>Valor estimado, revise antes de salvar</span></li>
        </ul>
      </aside>
    </main>
  );
}
