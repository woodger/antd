export const tagPlaceholderFamilies = ['Select', 'Cascader', 'TreeSelect'] as const;

export const tagPlaceholderParent = 42;
export const tagPlaceholderOptions = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Full beta', disabled: true, title: 'Beta tooltip' },
  { value: 'c', label: 0 }
];

export const tagPlaceholderProfiles = [
  { id: 'one', count: 1, output: 'markup', customTag: true },
  { id: 'all-fit', count: null, output: 'markup', customTag: true },
  { id: 'responsive', count: 'responsive', output: 'markup', customTag: true },
  { id: 'authored-labels', count: 1, output: 'labels', customTag: true },
  { id: 'scalar-zero', count: 0, output: 'zero', customTag: false },
  { id: 'scalar-title', count: 1, output: 'title', customTag: false },
  { id: 'empty-false', count: 1, output: 'false', customTag: false },
  { id: 'empty-null', count: 1, output: 'null', customTag: false },
  { id: 'empty-undefined', count: 1, output: 'undefined', customTag: false },
  { id: 'no-selection', count: 0, output: 'markup', customTag: true },
  { id: 'single', count: 0, output: 'markup', customTag: true }
] as const;

/** Distinguishes absent fields, opaque labels, and nested content in React and Svelte. */
export function tagPlaceholderContent(content: unknown): unknown {
  if (Array.isArray(content)) {
    return ['array', content.map(tagPlaceholderContent)];
  }
  if (typeof content === 'function' || content !== null && typeof content === 'object') {
    return ['markup'];
  }
  return [content === null ? 'null' : typeof content, content ?? null];
}

/** Records keys and values in the same order as the consumer receives them. */
export function tagPlaceholderRecords(records: readonly object[]) {
  return records.map(record => Object.entries(record).map(([key, value]) => [
    key, tagPlaceholderContent(value)
  ]));
}

/** Extracts only the feature output, leaving existing wrapper and comment nodes opaque. */
export function tagPlaceholderMarkup(body: string, stockSummary = false) {
  const markup = body.replaceAll(/<!--[\s\S]*?-->/g, '');
  const stockContent = stockSummary
    ? [...markup.matchAll(/selection-item-content\b[^>]*>([^<]*)<\/span>/g)].at(-1)?.[1].trim()
    : undefined;
  return {
    markers: [...markup.matchAll(/data-placeholder-(marker|label)(?:[\s=>])/g)].map(match => match[1]),
    stockContent: stockContent ?? null,
    zeroSummary: markup.includes('title="0"') && /selection-item-content\b[^>]*>\s*0\s*</.test(markup),
    computedTitle: markup.includes('title="Computed title"') && />\s*Computed title\s*</.test(markup),
    fallback: /\+\s+[123]\s+\.\.\./.test(markup)
  };
}
