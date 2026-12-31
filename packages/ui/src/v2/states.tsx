import type { ReactNode } from 'react';
import { cx } from './cx.js';
import { isBlankText } from './aria.js';

export interface StateProps {
  title: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** Empty screen: say what belongs here and offer the action that fills it. */
const shown = (node: ReactNode): boolean => node != null && node !== false && node !== true && node !== '' && !(typeof node === 'string' && isBlankText(node));

export function EmptyState({ title, children, icon, actions, className }: StateProps) {
  return (
    <div className={cx('gk-state', className)}>
      {shown(icon) && <div className="gk-state__icon" aria-hidden="true">{icon}</div>}
      {shown(title) && <h2 className="gk-state__title">{title}</h2>}
      {shown(children) && <p className="gk-state__body">{children}</p>}
      {shown(actions) && <div className="gk-state__actions">{actions}</div>}
    </div>
  );
}

/** Failure: say what went wrong and how to recover (retry, go back). */
export function ErrorState({ title, children, icon, actions, className }: StateProps) {
  return (
    <div role="alert" className={cx('gk-state gk-state--error', className)}>
      {shown(icon) && <div className="gk-state__icon" aria-hidden="true">{icon}</div>}
      {shown(title) && <h2 className="gk-state__title">{title}</h2>}
      {shown(children) && <p className="gk-state__body">{children}</p>}
      {shown(actions) && <div className="gk-state__actions">{actions}</div>}
    </div>
  );
}
