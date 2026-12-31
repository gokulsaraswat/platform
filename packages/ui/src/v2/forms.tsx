import {
  cloneElement,
  Fragment,
  isValidElement,
  useId,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cx } from './cx.js';
import { isBlankText } from './aria.js';

interface ControlA11y {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false';
}

export interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  /** Error text; also marks the control aria-invalid. */
  error?: ReactNode;
  className?: string;
  /** Exactly one control (Input, Select, Textarea or a native element). */
  children: ReactElement<ControlA11y>;
}

/** Wires label, hint and error to the control by id. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const auto = useId();
  const hasHint = hint !== undefined && hint !== null && hint !== false && hint !== true && hint !== '' && !(typeof hint === 'string' && isBlankText(hint));
  const hasError = error !== undefined && error !== null && error !== false && error !== true && error !== '' && !(typeof error === 'string' && isBlankText(error));
  // A native non-labelable element (div/span/p…) cannot be named by
  // <label htmlFor> and must not carry aria-invalid; render unwired like
  // fragments instead of emitting a dangling label association.
  const labelable = typeof children?.type !== 'string' ||
    (['button', 'input', 'select', 'textarea', 'meter', 'output', 'progress'].includes(children.type) &&
      // <input type=hidden> is not labelable: htmlFor would dangle.
      !(children.type === 'input' && (children.props as { type?: unknown })?.type === 'hidden'));
  if (!isValidElement(children) || children.type === Fragment || !labelable) {
    // Runtime guard for JS callers (and fragments, which cannot take an id):
    // render label + content unwired instead of crashing or pointing nowhere.
    return (
      <div className={cx('gk-field', className)}>
        {label != null && label !== false && label !== true && label !== '' && !(typeof label === 'string' && isBlankText(label)) && <span className="gk-label">{label}</span>}
        {children}
        {hasHint && <p className="gk-hint">{hint}</p>}
        {hasError && <p className="gk-field-error">{error}</p>}
      </div>
    );
  }
  // A whitespace id breaks aria-describedby token matching (hint/error
  // ids would split into dangling references); fall back to the auto id.
  const rawId = children.props.id;
  const id = typeof rawId === 'string' && rawId !== '' && !/\s/.test(rawId) ? rawId : auto;
  const hintId = hasHint ? `${id}-hint` : undefined;
  const errorId = hasError ? `${id}-error` : undefined;
  const describedBy = [...new Set([
    ...(typeof children.props['aria-describedby'] === 'string' ? children.props['aria-describedby'].split(/\s+/) : []),
    hintId, errorId,
  ].filter(Boolean))].join(' ') || undefined;
  // A boolean/empty label renders as an empty <label>: no accessible name
  // for the control and a dangling htmlFor. Omit it (consumer aria-label on
  // the control still applies) instead of emitting the empty element.
  const hasLabel = label != null && label !== false && label !== true && label !== '' && !(typeof label === 'string' && isBlankText(label));
  return (
    <div className={cx('gk-field', className)}>
      {hasLabel && (
        <label className="gk-label" htmlFor={id}>
          {label}
        </label>
      )}
      {cloneElement(children, { id, 'aria-describedby': describedBy, 'aria-invalid': hasError ? true : children.props['aria-invalid'] })}
      {hasHint && (
        <p className="gk-hint" id={hintId}>
          {hint}
        </p>
      )}
      {hasError && (
        <p className="gk-field-error" id={errorId} aria-live="polite">
          {error}
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx('gk-input', className)} />;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cx('gk-textarea', className)} />;
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...rest} className={cx('gk-select', className)} />;
}

export interface CheckProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
}

export function Checkbox({ label, className, ...rest }: CheckProps) {
  return (
    <label className={cx('gk-check', className)}>
      <input {...rest} type="checkbox" />
      {label != null && label !== false && label !== true && label !== '' && !(typeof label === 'string' && isBlankText(label)) && <span>{label}</span>}
    </label>
  );
}

export function Radio({ label, className, ...rest }: CheckProps) {
  return (
    <label className={cx('gk-check', className)}>
      <input {...rest} type="radio" />
      {label != null && label !== false && label !== true && label !== '' && !(typeof label === 'string' && isBlankText(label)) && <span>{label}</span>}
    </label>
  );
}

export function Switch({ label, className, ...rest }: CheckProps) {
  return (
    <label className={cx('gk-check', className)}>
      <input {...rest} type="checkbox" role="switch" className="gk-switch" />
      {label != null && label !== false && label !== true && label !== '' && !(typeof label === 'string' && isBlankText(label)) && <span>{label}</span>}
    </label>
  );
}
