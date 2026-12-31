import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx.js';
import { Spinner } from './display.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner, sets aria-busy and blocks clicks/submits while keeping the label for screen readers. */
  loading?: boolean;
  /** Square icon-only button; pass an aria-label. */
  icon?: boolean;
  children?: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon = false,
  type = 'button',
  className,
  disabled,
  onClick,
  'aria-busy': ariaBusy,
  'aria-disabled': ariaDisabled,
  children,
  ...rest
}: ButtonProps) {
  // JS callers can pass any string: unknown variant/size fall back
  // instead of interpolating arbitrary class names into the DOM.
  const v = (['primary', 'secondary', 'ghost', 'danger'] as const).includes(variant) ? variant : 'secondary';
  const sz = (['sm', 'md', 'lg'] as const).includes(size) ? size : 'md';
  const btnType = (['button', 'submit', 'reset'] as const).includes(type) ? type : 'button';
  return (
    <button
      {...rest}
      type={loading ? 'button' : btnType}
      className={cx(
        'gk-btn',
        v !== 'secondary' && `gk-btn--${v}`,
        sz !== 'md' && `gk-btn--${sz}`,
        icon && 'gk-btn--icon',
        className,
      )}
      disabled={disabled}
      aria-busy={loading ? true : ariaBusy}
      aria-disabled={loading ? true : ariaDisabled}
      onClick={loading ? (e) => e.preventDefault() : onClick}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
