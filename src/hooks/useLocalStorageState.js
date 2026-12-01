import { useEffect, useState } from 'react';

/**
 * useState que persiste no localStorage.
 * `read` converte o valor salvo (string | null) no estado inicial;
 * `write` converte o estado em string para salvar.
 */
export default function useLocalStorageState(key, read = (raw) => raw, write = (value) => value) {
  const [value, setValue] = useState(() => {
    try { return read(localStorage.getItem(key)); } catch { return read(null); }
  });
  useEffect(() => {
    try { localStorage.setItem(key, write(value)); } catch {}
  }, [key, value]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, setValue];
}
