import { Component } from 'react';
import { reportError } from '../lib/monitoring.js';

const RELOAD_KEY = 'nutrix-chunk-reload-at';
const RELOAD_WINDOW_MS = 10_000;

// Depois de um deploy, abas abertas podem pedir arquivos JS que não existem mais.
const isChunkLoadError = (error) => /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk/i.test(String(error?.message || ''));

/**
 * Captura erros de renderização para o app não virar uma tela em branco.
 * `resetKey`: quando muda (ex.: troca de rota), a tela de erro some sozinha.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (isChunkLoadError(error)) {
      // Recarrega sozinho para pegar a versão nova, no máximo uma vez a cada 10 s
      // (evita loop se o arquivo continuar faltando).
      let last = 0;
      try { last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0; } catch {}
      if (Date.now() - last > RELOAD_WINDOW_MS) {
        try { sessionStorage.setItem(RELOAD_KEY, String(Date.now())); } catch {}
        window.location.reload();
        return;
      }
    }
    reportError(error, { componentStack: info?.componentStack, area: this.props.area || 'app' });
  }

  componentDidUpdate(previousProps) {
    if (this.state.error && previousProps.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const chunk = isChunkLoadError(error);
    return (
      <div className="error-screen" role="alert">
        <div className="error-card">
          <h1>{chunk ? 'O app foi atualizado' : 'Algo deu errado nesta tela'}</h1>
          <p>
            {chunk
              ? 'Uma versão nova do Nutrix está disponível. Recarregue para continuar.'
              : 'Seus dados estão salvos. Tente de novo ou volte para o início.'}
          </p>
          <div className="error-actions">
            <button type="button" className="btn primary" onClick={() => window.location.reload()}>Recarregar</button>
            {!chunk && <a className="btn" href="/">Ir para o início</a>}
          </div>
          {import.meta.env.DEV && <pre className="error-detail">{String(error?.stack || error)}</pre>}
        </div>
      </div>
    );
  }
}
