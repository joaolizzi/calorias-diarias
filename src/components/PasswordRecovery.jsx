import { useState } from 'react';
import Modal from './Modal.jsx';
import { ChangePasswordForm } from './AccountModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

/** Aparece quando o usuário abre o link de "esqueci minha senha" do e-mail. */
export default function PasswordRecovery() {
  const { finishPasswordRecovery } = useAuth();
  const [done, setDone] = useState(false);

  return (
    <Modal title="Criar nova senha" onClose={finishPasswordRecovery} className="account-modal">
      {done ? (
        <div className="account-section" role="status">
          <p>Senha alterada. Você já está conectado.</p>
          <button type="button" className="btn primary" onClick={finishPasswordRecovery}>Continuar</button>
        </div>
      ) : (
        <>
          <p className="modal-sub">Escolha uma nova senha para sua conta.</p>
          <ChangePasswordForm submitLabel="Salvar nova senha" onDone={() => setDone(true)} />
        </>
      )}
    </Modal>
  );
}
