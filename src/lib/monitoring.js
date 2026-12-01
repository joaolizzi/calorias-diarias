// Monitoramento de erros opcional.
// Só ativa quando VITE_SENTRY_DSN está definido; sem ele, só registra no console.
// O SDK do Sentry é carregado sob demanda (não pesa no bundle principal).

const DSN = import.meta.env.VITE_SENTRY_DSN;
let sentryPromise = null;

function loadSentry() {
  if (!DSN) return null;
  if (!sentryPromise) {
    sentryPromise = import('@sentry/browser')
      .then((Sentry) => {
        Sentry.init({
          dsn: DSN,
          environment: import.meta.env.MODE,
          release: import.meta.env.VITE_APP_VERSION || undefined,
          sampleRate: 1,
          // Não envia dados pessoais por padrão (e-mail, IP).
          sendDefaultPii: false,
        });
        return Sentry;
      })
      .catch(() => null);
  }
  return sentryPromise;
}

export function initMonitoring() {
  if (!DSN) return;
  loadSentry();
}

/** Registra um erro. `context` vira "extra" no Sentry. */
export function reportError(error, context = {}) {
  console.error('[nutrix]', error, context);
  const promise = loadSentry();
  if (!promise) return;
  promise.then((Sentry) => { if (Sentry) Sentry.captureException(error, { extra: context }); });
}

/** Associa o id do usuário aos erros (sem e-mail). */
export function setMonitoringUser(userId) {
  const promise = loadSentry();
  if (!promise) return;
  promise.then((Sentry) => { if (Sentry) Sentry.setUser(userId ? { id: userId } : null); });
}
