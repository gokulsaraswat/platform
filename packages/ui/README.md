# @gokulsaraswat/ui

Design tokens + React UI. v1: `./tokens.css`, `./tailwind.css`, `./styles.css`,
`Footer`, `LegalPage`. v2 (additive): `./v2` components, `./v2/tokens.css`,
`./v2/components.css`, `./v2/tailwind.css`. Peer: `react@^19`. Full API:
`docs/CONTRACTS.md` in the platform repo.
CSS assumes no consumer reset (border-box included); Footer never emits unsafe-scheme links.
Device contract: `gkBreakpoints`/`gkDeviceForWidth`/`gkMediaQuery`
(phone <640, tablet 640-1023, laptop >=1024) + `.gk-hide-phone/tablet/laptop`.
