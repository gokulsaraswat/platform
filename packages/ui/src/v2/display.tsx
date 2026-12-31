import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx.js';
import { isBlankText } from './aria.js';

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Hover lift + press feedback for cards that contain a single primary link or button. */
  interactive?: boolean;
}

export function Card({ interactive = false, className, ...rest }: CardProps) {
  return <div {...rest} className={cx('gk-card', interactive && 'gk-card--interactive', className)} />;
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

const TONES: readonly Tone[] = ['neutral', 'accent', 'success', 'warning', 'danger', 'info'];
/** JS callers can pass any string: unknown tones fall back instead of
 *  interpolating arbitrary class names into the DOM. */
const safeTone = (tone: Tone, fallback: Tone = 'neutral'): Tone => (TONES.includes(tone) ? tone : fallback);

export function Badge({ tone = 'neutral', className, ...rest }: BadgeProps) {
  const t = safeTone(tone);
  return <span {...rest} className={cx('gk-badge', t !== 'neutral' && `gk-badge--${t}`, className)} />;
}

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  tone?: Exclude<Tone, 'neutral' | 'accent'>;
  title?: ReactNode;
}

/** danger/warning alerts announce immediately (role="alert"); others politely (role="status"). */
export function Alert({ tone = 'info', title, className, children, ...rest }: AlertProps) {
  const t = (['success', 'warning', 'danger', 'info'] as const).includes(tone) ? tone : 'info';
  const urgent = t === 'danger' || t === 'warning';
  return (
    // role after {...rest}: a consumer role must not silence the live
    // region (same rule Skeleton/Spinner already enforce).
    <div {...rest} role={urgent ? 'alert' : 'status'} aria-live={urgent ? 'assertive' : 'polite'} className={cx('gk-alert', t !== 'info' && `gk-alert--${t}`, className)}>
      {title != null && title !== false && title !== true && title !== '' && !(typeof title === 'string' && isBlankText(title)) && <p className="gk-alert__title">{title}</p>}
      {children}
    </div>
  );
}

export interface SkeletonProps extends HTMLAttributes<HTMLSpanElement> {
  width?: string;
  height?: string;
}

export function Skeleton({ width, height, className, style, ...rest }: SkeletonProps) {
  // aria-hidden content must never be focusable, carry a role, or contain
  // interactive children (JS callers can pass children through rest).
  delete rest.tabIndex;
  delete (rest as Record<string, unknown>).children;
  delete (rest as Record<string, unknown>).role;
  // aria-hidden content must not be editable or carry an accessible name.
  delete (rest as Record<string, unknown>).contentEditable;
  delete (rest as Record<string, unknown>)['aria-label'];
  delete (rest as Record<string, unknown>)['aria-labelledby'];
  delete (rest as Record<string, unknown>).dangerouslySetInnerHTML; // aria-hidden must not carry live/focusable markup
  return (
    <span
      {...rest}
      aria-hidden="true"
      className={cx('gk-skeleton', className)}
      style={{ inlineSize: width, blockSize: height, ...style }}
    />
  );
}

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  /** Accessible label; omit when the surrounding control already says what is loading. */
  label?: string;
}

export function Spinner({ label, className, ...rest }: SpinnerProps) {
  delete rest.tabIndex;
  delete (rest as Record<string, unknown>).children;
  delete (rest as Record<string, unknown>).role;
  delete (rest as Record<string, unknown>).contentEditable;
  delete (rest as Record<string, unknown>)['aria-label'];
  delete (rest as Record<string, unknown>)['aria-labelledby'];
  delete (rest as Record<string, unknown>).dangerouslySetInnerHTML;
  // Bidi/control in a stored label would spoof the announced text; a
  // bidi-only label is decorative, not an empty live region.
  // eslint-disable-next-line no-control-regex
  const clean = typeof label === 'string' ? label.replace(/[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 200) : '';
  const text = /[\uD800-\uDBFF]$/.test(clean) ? clean.slice(0, -1) : clean;
  return !isBlankText(text) ? (
    <span {...rest} role="status" aria-live="polite" className={cx('gk-spinner', className)}>
      <span className="gk-sr-only">{text}</span>
    </span>
  ) : (
    <span {...rest} aria-hidden="true" className={cx('gk-spinner', className)} />
  );
}

export function Kbd({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return <kbd {...rest} className={cx('gk-kbd', className)} />;
}
