# Ft decisions — self-asked, best answer, implemented

- Editor name? **InkForge** kept everywhere.
- First screen? **GSpace dashboard/Home first**; InkForge write-first on phone.
- Who can log in? **Anyone**; one Google/GitHub account links all apps
  (SSO copy in platform auth `ssoCopy`); guest/local work always works.
- Admin words in UI? **No** — Studio ✦; internal role names only in code.
- Notifications? **Off/minimal default**, cute bell toggle per app.
- Blog writing? **InkForge Blog draft → copy .mdx → Studio import**;
  platform `mdxBlogFrontmatter` is the contract. No silent upload
  (static app holds no service credentials).
- Languages? **8 authoring languages** (en/hi/hinglish/es/fr/de/ja/ar),
  UI cycle EN/हिन्दी/Hinglish first.
- Colour themes? **12 accent-only themes**, same ids every app.
- Offline/PWA/APK? **PWA offline shell + install**; APK = TWA wrap,
  signing/assetlinks owner-only (docs/APK.md per app, no secrets in repo).
- Backup? **Manual JSON backup/restore** in both apps, validated/capped.
- Sync? Cross-tab + flush-on-hide + manual backup now; account sync
  rides the one-login Supabase backend when migrations land.
- Font/cursor/transition? Cycle toggles (sans/serif/mono/rounded,
  auto/text/crosshair, calm/crazy/off), reduced-motion always wins.
- Error/offline text? **Changeable on device** (tap offline pill),
  persisted, capped.
- Shortcuts/print/top? `?` help, Alt+B/W/V/P/T (InkForge),
  Alt+P/T/1-6 (GSpace), print/PDF, glass back-to-top.
- Scroll progress? **No** — deliberately absent, test-enforced.
- Loading? **Blurred GS skeleton**, short-lived, never blocks.
- Speed vs animation? Balanced: lazy blocks, content-visibility,
  slow-display + reduced-motion kill animation, crazy is opt-in.
- Passes? Phone/tablet/laptop + motion/forced-colors/print audit
  tests in every app (3-pass static gate); real-device visual check
  remains parent/Ft (no live browser in subagent).
