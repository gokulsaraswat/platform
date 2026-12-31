'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cx } from './cx.js';
import { isBlankText } from './aria.js';

export interface DialogProps {
  open: boolean;
  /** Called on Escape, backdrop click or a close button; the parent sets open=false. */
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/** Native modal <dialog>: focus trap, Escape and top-layer come from the browser. */
export function Dialog({ open, onClose: onCloseProp, title, children, footer, className }: DialogProps) {
  // JS callers can pass a non-function; Escape/backdrop must not crash.
  const onClose = typeof onCloseProp === 'function' ? onCloseProp : () => {};
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Closing because the parent set open=false fires the native close event;
  // that must not call onClose again (a toggling onClose would reopen it).
  // A counter, not a flag: close events are queued tasks, so two quick
  // programmatic closes queue two events and both must be suppressed.
  const suppressClose = useRef(0);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (open && d.open && !d.matches(':modal')) {
      // Opened non-modally elsewhere: no focus trap/top layer. Reopen as
      // modal; suppress the close event this fires so onClose is not called.
      suppressClose.current += 1;
      d.close();
      d.showModal();
    }
    if (!open && d.open) {
      suppressClose.current += 1;
      d.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={cx('gk-dialog', className)}
      aria-labelledby={titleId}
      onClose={() => {
        if (suppressClose.current > 0) {
          suppressClose.current -= 1;
          return;
        }
        onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // Backdrop only: clicks on the dialog's own padding are inside the
        // box (target === dialog too) and must not close it.
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose();
      }}
    >
      <div className="gk-dialog__header">
        <h2 className="gk-dialog__title" id={titleId}>
          {/* aria-labelledby must name the dialog: a boolean/empty title
              would leave it nameless, so fall back to a plain name. */}
          {title != null && title !== false && title !== true && title !== '' && !(typeof title === 'string' && isBlankText(title)) ? title : 'Dialog'}
        </h2>
      </div>
      {children != null && children !== false && children !== true && children !== '' && !(typeof children === 'string' && isBlankText(children)) && <div className="gk-dialog__body">{children}</div>}
      {footer != null && footer !== false && footer !== true && footer !== '' && !(typeof footer === 'string' && isBlankText(footer)) && <div className="gk-dialog__footer">{footer}</div>}
    </dialog>
  );
}

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastItem {
  id: string | number;
  tone?: ToastTone;
  message: ReactNode;
  action?: ReactNode;
}

export interface ToastRegionProps {
  toasts: readonly ToastItem[];
  className?: string;
}

/** Presentational live region; the app owns the queue and timeouts. */
const TOAST_TONES: readonly ToastTone[] = ['info', 'success', 'warning', 'danger'];

export function ToastRegion({ toasts, className }: ToastRegionProps) {
  // Non-array data, null rows and duplicate ids (React key collisions /
  // dropped toasts) must not crash or silently swallow notifications;
  // unknown tones fall back to info instead of arbitrary class names.
  const seen = new Set<string>();
  const rows = (Array.isArray(toasts) ? toasts : []).filter((t) => {
    if (!t || (typeof t.id !== 'string' && typeof t.id !== 'number')) return false;
    // An empty toast still takes a live-region slot and announces nothing.
    if (t.message == null || t.message === false || t.message === true || t.message === '' || (typeof t.message === 'string' && isBlankText(t.message))) return false;
    const key = String(t.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return (
    <div className={cx('gk-toast-region', className)} role="region" aria-label="Notifications">
      {rows.map((t) => {
        const tone = t.tone && TOAST_TONES.includes(t.tone) ? t.tone : 'info';
        return (
        <div key={t.id} className={cx('gk-toast', tone !== 'info' && `gk-toast--${tone}`)} role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}>
          <div>{t.message}</div>
          {t.action}
        </div>
        );
      })}
    </div>
  );
}
