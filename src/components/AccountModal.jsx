import { useState } from 'react';
import Modal from './Modal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

const MIN_PASSWORD = 6;

function PasswordFields({ password, setPassword, confirm, setConfirm, idPrefix }) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-password`}>Nova senha</label>
        <input id={`${idPrefix}-password`} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={MIN_PASSWORD} autoComplete="new-password" placeholder="Mínimo de 6 caracteres" />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-confirm`}>Repita a senha</label>
        <input id={`${idPrefix}-confirm`} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={MIN_PASSWORD} autoComplete="new-password" />
      </div>
    </>
  );
}

const passwordProblem = (password, confirm) => {
  if (password.length < MIN_PASSWORD) return `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`;
  if (password !== confirm) return 'As senhas não são iguais.';
  return '';
};

/** Visitante: transforma a conta anônima em conta com e-mail, mantendo os dados. */
function SaveGuestAccount({ onDone }) {
  const { upgradeAnonymousAccount } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    const problem = passwordProblem(password, confirm);
    if (problem) { setErr(problem); return; }
    setBusy(true); setErr('');
    try {
      const { needsConfirmation } = await upgradeAnonymousAccount(email.trim(), password);
      if (needsConfirmation) setPendingEmail(email.trim());
      else onDone('Conta salva! Agora você pode entrar com seu e-mail em qualquer aparelho.');
    } catch (e) {
      setErr(/already|registered|exists/i.test(e?.message || '') ? 'Esse e-mail já tem uma conta. Use outro e-mail.' : (e?.message || 'Não foi possível salvar a conta.'));
    } finally { setBusy(false); }
  };

  if (pendingEmail) {
    return (
      <div className="account-section" role="status">
        <p>Enviamos um link de confirmação para <strong>{pendingEmail}</strong>.</p>
        <p className="muted">Abra o link neste aparelho. Depois, volte em <em>Minha conta</em> e defina sua senha. Seus registros continuam aqui enquanto isso.</p>
      </div>
    );
  }

  return (
    <form className="account-section" onSubmit={submit}>
      <p className="modal-sub">Você está como <strong>visitante</strong>. Se sair da conta ou limpar o navegador, seus registros se perdem. Salve com um e-mail para manter tudo e acessar de qualquer aparelho.</p>
      <div className="field">
        <label htmlFor="acc-email">E-mail</label>
        <input id="acc-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="seu@email.com" />
      </div>
      <PasswordFields idPrefix="acc" password={password} setPassword={setPassword} confirm={confirm} setConfirm={setConfirm} />
      {err && <div className="err" role="alert">{err}</div>}
      <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar minha conta'}</button>
    </form>
  );
}

/** Usuário com e-mail: troca de senha (também usado para definir a primeira senha). */
export function ChangePasswordForm({ onDone, submitLabel = 'Alterar senha' }) {
  const { updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    const problem = passwordProblem(password, confirm);
    if (problem) { setErr(problem); return; }
    setBusy(true); setErr('');
    try { await updatePassword(password); onDone('Senha atualizada.'); }
    catch (e) { setErr(e?.message || 'Não foi possível alterar a senha.'); }
    finally { setBusy(false); }
  };

  return (
    <form className="account-section" onSubmit={submit}>
      <PasswordFields idPrefix="pwd" password={password} setPassword={setPassword} confirm={confirm} setConfirm={setConfirm} />
      {err && <div className="err" role="alert">{err}</div>}
      <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Salvando…' : submitLabel}</button>
    </form>
  );
}

export default function AccountModal({ onClose }) {
  const { user, isAnonymous } = useAuth();
  const [message, setMessage] = useState('');

  return (
    <Modal title="Minha conta" onClose={onClose} className="account-modal">
      {message ? (
        <div className="account-section" role="status">
          <p>{message}</p>
          <button type="button" className="btn primary" onClick={onClose}>Fechar</button>
        </div>
      ) : isAnonymous ? (
        <SaveGuestAccount onDone={setMessage} />
      ) : (
        <>
          <p className="modal-sub">Conectado como <strong>{user?.email}</strong>.</p>
          <ChangePasswordForm onDone={setMessage} />
        </>
      )}
    </Modal>
  );
}
