import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useDialog } from '../../hooks/useDialog';

const WIDTH = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl', full: 'max-w-6xl' } as const;

export interface DialogProps {
  title: React.ReactNode;
  /** Accessible name, when it has to say more than the visible title. */
  label?: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  size?: keyof typeof WIDTH;
  /** Leave out when the person has to answer before going on. */
  onClose?: () => void;
  closeLabel?: string;
  /** Work in progress: the dialog cannot be closed or changed. */
  busy?: boolean;
  /** Tabs or filters that stay in place above the scrolling part. */
  toolbar?: React.ReactNode;
  /** The button row. It never scrolls away: secondary buttons first, the primary one last. */
  footer?: React.ReactNode;
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  bodyClassName?: string;
  children?: React.ReactNode;
  'data-testid'?: string;
}

/**
 * The one dialog frame: attached to the page body so no screen can clip or shift it, the title and the
 * button row stay put and only the middle scrolls. Render it only while it is open.
 */
export const Dialog: React.FC<DialogProps> = ({
  title, label, description, icon: Icon, size = 'md', onClose, closeLabel = 'Đóng', busy = false, toolbar, footer, onSubmit,
  bodyClassName = 'space-y-4', children, 'data-testid': testId,
}) => {
  const name = label ?? (typeof title === 'string' ? title : 'Hộp thoại');
  const dialog = useDialog(true, name, onClose, busy);
  const Content = (onSubmit ? 'form' : 'div') as 'form';

  return createPortal(
    <div data-testid={testId} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 font-ui text-slate-900">
      <div ref={dialog} role="dialog" aria-modal="true" aria-label={name} aria-busy={busy}
        className={`flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-sm shadow-2xl ${WIDTH[size]}`}>
        <Content onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <header className="flex shrink-0 items-start gap-3 border-b border-slate-200 px-5 py-3.5">
            {Icon && <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />}
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-lg font-bold leading-snug text-slate-900">{title}</h2>
              {description && <div className="mt-0.5 text-[13px] text-slate-600">{description}</div>}
            </div>
            {onClose && (
              <button type="button" onClick={onClose} disabled={busy} aria-label={closeLabel} title="Đóng" className="btn btn-ghost btn-sm btn-icon -mr-1.5">
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            )}
          </header>
          {toolbar && <div className="shrink-0 border-b border-slate-200 px-5 py-2">{toolbar}</div>}
          <fieldset disabled={busy} className="contents">
            <div className={`min-h-0 flex-1 overflow-y-auto px-5 py-4 ${bodyClassName}`}>{children}</div>
            {footer && <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">{footer}</footer>}
          </fieldset>
        </Content>
      </div>
    </div>,
    document.body,
  );
};
