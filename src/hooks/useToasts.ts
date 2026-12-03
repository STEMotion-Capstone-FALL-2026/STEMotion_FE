import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastItem } from '../components/layout/ToastContainer';
import { displayableError } from '../services/errorMessages';

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const sequence = useRef(0);
  const timers = useRef(new Map<number, number>());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(timer => window.clearTimeout(timer));
      pending.clear();
    };
  }, []);

  const dismissToast = useCallback((id: number) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts(items => items.filter(item => item.id !== id));
  }, []);

  const showToast = useCallback((raw: string, type: ToastItem['type'] = 'success') => {
    // A warning may carry a thrown error's text (a browser or library message in
    // English); the user gets a Vietnamese sentence and the original goes to the console.
    const message = type === 'warn' ? displayableError(raw) : raw;
    if (message !== raw) console.warn('[toast]', raw);
    const id = ++sequence.current;
    setToasts(items => items.some(item => item.message === message && item.type === type)
      ? items : [...items, { id, message, type }]);
    timers.current.set(id, window.setTimeout(() => dismissToast(id), type === 'warn' ? 6000 : 3200));
  }, [dismissToast]);

  return { toasts, showToast, dismissToast };
}
