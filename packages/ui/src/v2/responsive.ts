/** Round 33: one device contract for every app. Consumers were
 * re-deriving phone/tablet/laptop cut-offs locally (639/640,
 * 767/768, 1023/1024 all in use), so the same viewport read as
 * phone in one app and tablet in another. Canonical: phone
 * <640px, tablet 640-1023px, laptop >=1024px (the dominant
 * 639/1023 max-width + 640/1024 min-width pair across the five
 * apps); md/xl stay available for finer CSS. CSS twins:
 * .gk-hide-phone/.gk-hide-tablet/.gk-hide-laptop in
 * components.css use the same rem boundaries. */
export const gkBreakpoints = Object.freeze({ sm: 640, md: 768, lg: 1024, xl: 1280 });

export type GkDevice = 'phone' | 'tablet' | 'laptop';

/** Junk width (NaN/negative/non-number from a resize handler or
 * SSR guess) reads phone — mobile-first is the safe layout. */
export const gkDeviceForWidth = (width: unknown): GkDevice =>
  typeof width !== 'number' || !Number.isFinite(width) || width < gkBreakpoints.sm
    ? 'phone'
    : width < gkBreakpoints.lg
      ? 'tablet'
      : 'laptop';

/** matchMedia string for a device; unknown device -> phone query
 * (same mobile-first fallback, never a query that matches all). */
export const gkMediaQuery = (device: unknown): string =>
  device === 'tablet'
    ? '(40rem <= width < 64rem)'
    : device === 'laptop'
      ? '(width >= 64rem)'
      : '(width < 40rem)';
