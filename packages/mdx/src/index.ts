/**
 * Allowlisted MDX component registry — the single contract for the chain:
 * shared package -> InkForge palette -> MDX document -> Best Portfolio
 * rendering -> Super Admin review -> chatbot context.
 * Renderers MUST only render names in this registry, with string props only;
 * unknown components and expression props are never executed.
 */
export interface MdxPropSpec {
  name: string;
  required?: boolean;
  /** Allowed values, when the prop is an enum. */
  values?: readonly string[];
  description: string;
}
export interface MdxComponentSpec {
  name: string;
  label: string;
  description: string;
  /** Insert snippet used by the editor palette. */
  snippet: string;
  props: readonly MdxPropSpec[];
  children: 'none' | 'markdown' | 'lines';
  /** Portfolio `embeds[]` type this maps to, when it is an embed. */
  embedType?: 'youtube' | 'spotify' | 'tweet' | 'codepen' | 'image';
  /** One-line hint so the chatbot can describe/answer about this block. */
  chatbotHint: string;
}

const p = (name: string, description: string, extra: Partial<MdxPropSpec> = {}): MdxPropSpec => ({ name, description, ...extra });

export const mdxComponents: readonly MdxComponentSpec[] = [
  { name: 'Callout', label: 'Callout', description: 'Note / tip / warning box', snippet: '<Callout type="tip" title="Tip">\nWrite the callout text here.\n</Callout>', props: [p('type', 'Tone', { values: ['note', 'tip', 'important', 'warning', 'caution'] }), p('title', 'Heading')], children: 'markdown', chatbotHint: 'Highlighted note box.' },
  { name: 'YouTube', label: 'YouTube', description: 'Video embed card', snippet: '<YouTube id="dQw4w9WgXcQ" title="Video title" />', props: [p('id', 'YouTube video id', { required: true }), p('title', 'Caption')], children: 'none', embedType: 'youtube', chatbotHint: 'Embedded YouTube video.' },
  { name: 'Spotify', label: 'Spotify', description: 'Track / album / playlist card', snippet: '<Spotify url="https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC" title="Track title" />', props: [p('url', 'open.spotify.com URL', { required: true }), p('title', 'Caption')], children: 'none', embedType: 'spotify', chatbotHint: 'Embedded Spotify audio.' },
  { name: 'Tweet', label: 'Tweet / X', description: 'Post embed card', snippet: '<Tweet url="https://x.com/user/status/1234567890" />', props: [p('url', 'x.com status URL', { required: true })], children: 'none', embedType: 'tweet', chatbotHint: 'Embedded X post.' },
  { name: 'CodePen', label: 'CodePen', description: 'Pen embed card', snippet: '<CodePen url="https://codepen.io/user/pen/AbCdEf" title="Pen title" />', props: [p('url', 'codepen.io pen URL', { required: true }), p('title', 'Caption')], children: 'none', embedType: 'codepen', chatbotHint: 'Embedded CodePen demo.' },
  { name: 'Mermaid', label: 'Mermaid', description: 'Diagram source card', snippet: '<Mermaid title="Flow">\ngraph TD\n  A[Start] --> B[Done]\n</Mermaid>', props: [p('title', 'Caption')], children: 'lines', chatbotHint: 'Mermaid diagram; children are diagram source.' },
  { name: 'Image', label: 'Image', description: 'Image with caption', snippet: '<Image src="https://example.com/image.png" alt="Describe the image" caption="Caption" />', props: [p('src', 'https image URL', { required: true }), p('alt', 'Alt text', { required: true }), p('caption', 'Caption')], children: 'none', embedType: 'image', chatbotHint: 'Image with alt text and caption.' },
  { name: 'Table', label: 'Table', description: 'Captioned Markdown table', snippet: '<Table caption="Results">\n\n| Column | Value |\n| --- | --- |\n| Row | 1 |\n\n</Table>', props: [p('caption', 'Caption')], children: 'markdown', chatbotHint: 'Data table; children are a Markdown table.' },
  { name: 'Calendar', label: 'Calendar', description: 'Date / event card', snippet: '<Calendar date="2027-01-15" title="Event title" description="What happens" />', props: [p('date', 'ISO date'), p('title', 'Event title'), p('description', 'Details')], children: 'markdown', chatbotHint: 'Dated event card.' },
  { name: 'Chart', label: 'Chart', description: 'Simple bar chart (Label:value, …)', snippet: '<Chart type="bar" title="Scores" data="Java:80,Spring:90,Kafka:65" />', props: [p('type', 'Chart type', { values: ['bar'] }), p('title', 'Caption'), p('data', 'Label:value pairs', { required: true })], children: 'none', chatbotHint: 'Bar chart; data prop holds Label:value pairs.' },
  { name: 'Quiz', label: 'Quiz', description: 'Question with options + answer', snippet: '<Quiz question="Which keyword creates a thread?" options="run|start|begin" answer="start" />', props: [p('question', 'Question', { required: true }), p('options', 'Pipe-separated options'), p('answer', 'Correct answer')], children: 'none', chatbotHint: 'Quiz question with options and a hidden answer.' },
  { name: 'Calculator', label: 'Calculator', description: 'Interactive calculator card', snippet: '<Calculator title="Calculator" />', props: [p('title', 'Caption')], children: 'none', chatbotHint: 'Interactive calculator widget (no static content).' },
  { name: 'Accordion', label: 'Accordion', description: 'Collapsible section', snippet: '<Accordion title="More detail">\nHidden until opened.\n</Accordion>', props: [p('title', 'Summary heading')], children: 'markdown', chatbotHint: 'Collapsible detail section.' },
  { name: 'Steps', label: 'Steps', description: 'Numbered step list, one per line', snippet: '<Steps title="How to">\nFirst step\nSecond step\n</Steps>', props: [p('title', 'Caption')], children: 'lines', chatbotHint: 'Ordered steps, one per line.' },
  { name: 'Badge', label: 'Badge', description: 'Label chip (e.g. difficulty)', snippet: '<Badge label="Intermediate" tone="tip" />', props: [p('label', 'Chip text', { required: true }), p('tone', 'Tone', { values: ['note', 'tip', 'important', 'warning', 'caution'] })], children: 'none', chatbotHint: 'Small label chip.' },
  { name: 'Progress', label: 'Progress', description: 'Progress bar 0-100', snippet: '<Progress label="Course progress" value="40" />', props: [p('label', 'Caption'), p('value', '0-100', { required: true })], children: 'none', chatbotHint: 'Progress bar with a percentage value.' },
  { name: 'Timeline', label: 'Timeline', description: 'Dated milestones, one per line', snippet: '<Timeline title="Journey">\n2024 — Started\n2025 — Shipped v1\n</Timeline>', props: [p('title', 'Caption')], children: 'lines', chatbotHint: 'Timeline milestones, one per line.' },
];

export const mdxComponentNames: readonly string[] = mdxComponents.map((c) => c.name);

const byName = new Map(mdxComponents.map((c) => [c.name, c]));
export const getMdxComponent = (name: string): MdxComponentSpec | undefined => byName.get(name);
export const isAllowlistedMdxComponent = (name: string): boolean => byName.has(name);

/** Validate string props against the registry. Returns human-readable errors. */
export function validateMdxProps(name: string, props: Record<string, unknown>): string[] {
  const spec = byName.get(name);
  if (!spec) return [`<${name}> is not an allowlisted MDX component`];
  const errors: string[] = [];
  for (const prop of spec.props) {
    const value = props[prop.name];
    if (value === undefined || value === '') {
      if (prop.required) errors.push(`<${name}> requires prop "${prop.name}"`);
      continue;
    }
    if (typeof value !== 'string') errors.push(`<${name}> prop "${prop.name}" must be a string`);
    else if (prop.values && !prop.values.includes(value)) errors.push(`<${name}> prop "${prop.name}" must be one of ${prop.values.join(', ')}`);
  }
  return errors;
}
