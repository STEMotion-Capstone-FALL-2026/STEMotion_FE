import { useCallback } from 'react';
import type { ToastItem } from '../components/layout/ToastContainer';
import { dismissAppToast, showAppToast } from '../lib/toast';

const EMPTY_TOASTS: ToastItem[] = [];

export function useToasts() {
  const dismissToast = useCallback((id: number) => {
    dismissAppToast(id);
  }, []);

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    showAppToast(message, type);
  }, []);

  return { toasts: EMPTY_TOASTS, showToast, dismissToast };
}
