# @gokulsaraswat/mdx

Allowlisted MDX component registry (18 components) — single contract for
InkForge palette -> MDX -> Best Portfolio rendering -> Super Admin -> chatbot.
Renderers render only registry names with string props; unknown JSX and
expression props are never executed. InkForge (static, no build) mirrors this
registry in `js/inkforge.js`; keep both in sync when adding a component.

Exports: `mdxComponents`, `mdxComponentNames`, `getMdxComponent`,
`isAllowlistedMdxComponent`, `validateMdxProps` (authoring-time: unknown
props, non-https URLs, Progress range, Calendar ISO date, Chart
Label:value data, Quiz answer-in-options, YouTube id shape),
`validateMdxComponent` (props + children shape: empty body,
body text a self-closing component would drop, Table separator row),
`mdxLegacyAliases` (Code/Video/DataTable read-compat mapping),
`getMdxChatbotHint`, `searchMdxComponents` / `orderMdxComponents`
(shared palette search + favourites/recents/hidden ordering for every
insert surface), `extractMdxComponents` / `validateMdxDocument`
(whole-document publish check; code-fence examples ignored, expression/
duplicate props and legacy aliases rejected) / `mdxToPlainText`
(chatbot/RAG text; ids, URLs and Quiz answers dropped),
`mdxOutline` (heading level/text/slug list for TOCs, deduped slugs),
`mdxComponentInventory`/`mdxUnusedComponentNames` (allowlisted usage counts in registry order + unused names for palette suggestions),
`mdxLinkInventory` (links+images outside fences/frontmatter, deduped, document order — InkForge parity),
`mdxReadingStats` (words/characters/reading minutes/components/headings
for editor and blog headers), `mdxLanguages`/`getMdxLanguage`
(code+label+htmlLang+dir; hinglish->hi, ar->rtl) +
`nextMdxLanguage` cycle (optional app subset), `mdxColourThemes`
(12 id+label+accent) + `getMdxColourTheme`/`nextMdxColourTheme`, `mdxBlogFrontmatter`, `mdxDocMode`/`mdxModeFileName`, `mdxBlocks`/`mdxTurnBlock`/`mdxMoveBlock`
(Notion block split/turn/reorder, InkForge parity), and the
`MdxComponentSpec` / `MdxPropSpec` / `MdxComponentUsage` /
`MdxLegacyAlias` types. Chain state and consumer bump commands:
`docs/CONSUMER-BUMPS.md` in the platform repo.
Registry is frozen at runtime; embed URL validation matches what both renderers render.
