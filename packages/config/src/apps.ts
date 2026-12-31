/** Every app on the platform. Used as `user_roles.app`, `access_requests.app` and hub tile ids. */
export const appIds = Object.freeze(['hub', 'admin', 'portfolio', 'gspace', 'studio', 'gym', 'converter'] as const);

export type AppId = (typeof appIds)[number];

/** Canonical live URL per app (single source for cross-links, hub tiles, embeds).
 *  `gym`/`converter` have no confirmed live URL yet, so they are absent. */
export const appLiveUrls = {
  hub: 'https://gokulmobilize.vercel.app/apps/',
  admin: 'https://admin-eta-six-83.vercel.app/login',
  portfolio: 'https://bestportofolio.vercel.app/',
  gspace: 'https://g-space-mauve.vercel.app/',
  studio: 'https://gokulsaraswat.github.io/Markdown-studio/',
} as const satisfies Partial<Record<AppId, string>>;
Object.freeze(appLiveUrls);

export type LiveAppId = keyof typeof appLiveUrls;

/** Human name per app — one spelling for hub tiles, cross-links, footers. */
export const appDisplayNames: Readonly<Record<AppId, string>> = Object.freeze({
  hub: 'G Mobilize',
  admin: 'Studio ✦',
  portfolio: 'Best Portfolio',
  gspace: 'GSpace',
  studio: 'InkForge',
  gym: 'Gym',
  converter: 'Converter',
});

export const isAppId = (value: unknown): value is AppId =>
  typeof value === 'string' && (appIds as readonly string[]).includes(value);
export const isLiveAppId = (value: unknown): value is LiveAppId =>
  // Object.hasOwn, not `in`: 'toString'/'constructor' are inherited
  // Object.prototype keys and blessed junk ids as live apps.
  typeof value === 'string' && Object.hasOwn(appLiveUrls, value);

export interface SiblingAppLink {
  id: LiveAppId;
  name: string;
  href: string;
}
/** Cross-links to the other live apps (all five when `current` is unknown
 * or not live), in canonical app order. Fresh objects; safe to mutate. */
export function siblingAppLinks(current?: unknown): SiblingAppLink[] {
  return appIds
    .filter((id): id is LiveAppId => isLiveAppId(id) && id !== current)
    .map((id) => ({ id, name: appDisplayNames[id], href: appLiveUrls[id] }));
}
