import React from 'react';
import { Toaster } from 'sonner';

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'info' | 'warn' | 'error';
}

interface ToastContainerProps {
  toasts?: ToastItem[];
  onDismiss?: (id: number) => void;
}

/**
 * Global STEMotion Toaster backed by `sonner`:
 * - Anchored at bottom-right across all routes (including Login & Admin Portal)
 * - `expand` + `gap={10}` keeps 2..4 simultaneous toasts cleanly stacked vertically with zero overlap
 * - `visibleToasts={4}` queues overflow smoothly so errors never flood the viewport
 */
export const AppToaster: React.FC = () => (
  <Toaster
    position="top-center"
    theme="light"
    expand
    visibleToasts={4}
    gap={10}
    offset={14}
    swipeDirections={['top', 'right']}
    style={{ zIndex: 9999 }}
    toastOptions={{
      unstyled: true,
      className: 'pointer-events-auto',
    }}
  />
);

/** Backward-compatible export kept for legacy imports; rendering is handled globally by `<AppToaster />`. */
export const ToastContainer: React.FC<ToastContainerProps> = () => null;
