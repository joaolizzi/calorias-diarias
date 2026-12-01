// Cache local do plano de treino, separado por usuário.
// Fica num módulo próprio para o AuthContext não carregar o catálogo de exercícios.
export const WORKOUT_CACHE_PREFIX = 'nutrix-workout-plan:';
export const cacheKey = (userId) => `${WORKOUT_CACHE_PREFIX}${userId}`;

/** Remove os caches locais de treino (usado ao sair da conta). */
export function clearWorkoutCache() {
  try {
    Object.keys(localStorage).filter((key) => key.startsWith(WORKOUT_CACHE_PREFIX)).forEach((key) => localStorage.removeItem(key));
  } catch {}
}
