# @gokulsaraswat/mdx

## 0.1.1

### Patch Changes

- Stricter authoring-time `validateMdxProps` (unknown props, https URLs, Progress 0-100, Calendar ISO date, Chart Label:value data, Quiz answer in options, YouTube id shape, real calendar dates, Spotify/Tweet/CodePen host checks, Quiz options shape, strict Progress number), plus `mdxLegacyAliases` (Code/Video/DataTable mapping) and `getMdxChatbotHint` exports for the Super Admin / chatbot chain steps.

## 0.1.0

### Minor Changes

- 93c72ef: New package: allowlisted MDX component registry (17 components incl. Calculator, Accordion, Steps, Badge, Progress) with prop specs, editor snippets, embed mapping and chatbot hints, plus `validateMdxProps`.
