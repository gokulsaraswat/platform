/** True for strings with nothing visible: whitespace, zero-width or
 *  bidi-mark-only text renders as an empty label/heading/live region. */
export const isBlankText = (value: string): boolean =>
  value.replace(/[\u200b-\u200d\u2060\ufeff\u00ad\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim() === '';

/** Props for the panel controlled by a Tabs tab; safe to call in server components. */
/** Ids are percent-encoded on both sides (Tabs + panel) so tab ids or
 *  prefixes containing spaces/colons still produce valid, matching DOM
 *  ids and aria references. Plain ids pass through unchanged. */
/** encodeURIComponent throws URIError on lone surrogates (JS callers can
 *  pass them in ids from untrusted data). Encode each lone surrogate as
 *  %uXXXX — a shape encodeURIComponent never emits (% is always followed
 *  by two hex digits) — so encoding stays injective: replacing them with
 *  U+FFFD made id "x\uD800" collide with the literal id "x\uFFFD". */
export const encodeId = (value: string): string => {
  const s = String(value);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && !(s.charCodeAt(i + 1) >= 0xdc00 && s.charCodeAt(i + 1) <= 0xdfff))
      out += `%u${code.toString(16).toUpperCase()}`;
    else if (code >= 0xdc00 && code <= 0xdfff && !(s.charCodeAt(i - 1) >= 0xd800 && s.charCodeAt(i - 1) <= 0xdbff))
      out += `%u${code.toString(16).toUpperCase()}`;
    else if (code >= 0xd800 && code <= 0xdfff)
      { out += encodeURIComponent(s.slice(i, i + 2)); i++; }
    else out += encodeURIComponent(s[i]);
  }
  return out;
};

// Length-prefixed prefix: plain concatenation collided across instances
// (prefix "a-tab-b"/id "c" vs prefix "a"/id "b-tab-c" -> same DOM id).
export const tabDomId = (idPrefix: string, kind: 'tab' | 'panel', id: string): string =>
  `${String(idPrefix).length}-${encodeId(idPrefix)}-${kind}-${encodeId(id)}`;

export const tabPanelProps = (idPrefix: string, id: string, active: string) => ({
  role: 'tabpanel' as const,
  id: tabDomId(idPrefix, 'panel', id),
  'aria-labelledby': tabDomId(idPrefix, 'tab', id),
  hidden: id !== active,
  tabIndex: 0,
});
