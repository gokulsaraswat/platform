'use client';

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from './cx.js';
import { isBlankText, tabDomId } from './aria.js';

export interface TabItem {
  id: string;
  label: ReactNode;
}

export interface TabsProps {
  tabs: readonly TabItem[];
  value: string;
  onChange: (id: string) => void;
  /** Accessible name of the tab list. */
  label: string;
  /** Prefix for tab/panel ids; panels use `${idPrefix}-panel-${id}`. */
  idPrefix: string;
  className?: string;
}

/** WAI-ARIA tabs with roving tabindex and arrow/Home/End keys. Render panels with tabPanelProps(). */
export function Tabs({ tabs, value, onChange, label, idPrefix, className }: TabsProps) {
  const list = useRef<HTMLDivElement>(null);
  // Duplicate ids would emit duplicate DOM ids and aria-controls targets.
  const uniqueTabs = (Array.isArray(tabs) ? tabs : []).filter(
    (t, i, all) => t && typeof t.id === 'string' && t.id !== '' && t.label != null && t.label !== false && t.label !== true && t.label !== '' && !(typeof t.label === 'string' && isBlankText(t.label)) &&
      all.findIndex((x) => x?.id === t.id) === i,
  );
  const prefix = typeof idPrefix === 'string' && idPrefix !== '' ? idPrefix : 'gk-tabs';
  const change = typeof onChange === 'function' ? onChange : () => {};

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!uniqueTabs.length || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    // Move from the tab that actually has focus (value may have changed
    // externally since), falling back to the selected tab.
    const focused = list.current
      ? [...list.current.querySelectorAll<HTMLButtonElement>('[role="tab"]')].indexOf(document.activeElement as HTMLButtonElement)
      : -1;
    const found = uniqueTabs.findIndex((t) => t.id === value);
    const i = focused >= 0 ? focused : found === -1 ? 0 : found;
    const last = uniqueTabs.length - 1;
    // In RTL the visual next tab is to the left (WAI-ARIA tabs pattern).
    const rtl = list.current ? getComputedStyle(list.current).direction === 'rtl' : false;
    const forward = i === last ? 0 : i + 1;
    const back = i === 0 ? last : i - 1;
    const next = {
      ArrowRight: rtl ? back : forward,
      ArrowLeft: rtl ? forward : back,
      Home: 0,
      End: last,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    change(uniqueTabs[next].id);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div ref={list} role="tablist" aria-label={typeof label === 'string' && !isBlankText(label) ? label : 'Tabs'} className={cx('gk-tabs', className)} onKeyDown={onKeyDown}>
      {uniqueTabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={tabDomId(prefix, 'tab', t.id)}
          aria-controls={tabDomId(prefix, 'panel', t.id)}
          aria-selected={t.id === value}
          tabIndex={t.id === value || (uniqueTabs.every((x) => x.id !== value) && t === uniqueTabs[0]) ? 0 : -1}
          className="gk-tab"
          onClick={() => change(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export interface SkipLinkProps { /** Fragment target, e.g. "#main". Junk falls back to "#main". */ href?: string; label?: ReactNode; className?: string; }

/** Keyboard skip link: hidden until focused, then a glass pill (phone-safe). */
export function SkipLink({ href = '#main', label = 'Skip to content', className }: SkipLinkProps) {
  const target = typeof href === 'string' && /^#[A-Za-z][\w-]{0,63}$/.test(href) ? href : '#main';
  const text = label == null || label === false || label === true || (typeof label === 'string' && isBlankText(label)) ? 'Skip to content' : label;
  return <a href={target} className={cx('gk-skip-link', className)}>{text}</a>;
}
