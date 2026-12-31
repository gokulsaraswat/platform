/** Every app on the platform. Used as `user_roles.app`, `access_requests.app` and hub tile ids. */
export const appIds = ['hub', 'admin', 'portfolio', 'gspace', 'studio', 'gym', 'converter'] as const;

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

export type LiveAppId = keyof typeof appLiveUrls;
