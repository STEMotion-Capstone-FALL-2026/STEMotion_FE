import React from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog } from './Dialog';

export interface ConfirmRequest {
  /** The question, e.g. `Xóa tài khoản "An"?` */
  title: string;
  /** What happens afterwards, so the person can decide. */
  message?: React.ReactNode;
  /** The action itself ("Xóa tài khoản"), never "OK". */
  confirmLabel: string;
  cancelLabel?: string;
  /** Red confirm button for something that removes or stops. */
  danger?: boolean;
}

/** The one confirmation box, in place of `window.confirm`. Resolves to true only when the person confirms. */
export function confirmAction({ title, message, confirmLabel, cancelLabel = 'Hủy', danger = false }: ConfirmRequest): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const answer = (yes: boolean) => {
      root.unmount();
      host.remove();
      resolve(yes);
    };
    root.render(
      <Dialog title={title} size="sm" onClose={() => answer(false)}
        footer={<>
          <button type="button" className="btn btn-secondary" onClick={() => answer(false)}>{cancelLabel}</button>
          <button type="button" className={`btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`} onClick={() => answer(true)}>{confirmLabel}</button>
        </>}>
        {message && <div className="text-slate-700">{message}</div>}
      </Dialog>,
    );
  });
}
