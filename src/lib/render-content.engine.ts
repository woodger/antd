// Determines slot presence, caches content, and reads search text while retaining Snippet identity.
import type { ContentRenderer, RenderEmptyContent } from './types';

/** Recognizes producers without treating an array or a Snippet as a render callback. */
export function isContentRenderer(value: unknown): value is ContentRenderer {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && 'render' in value && typeof value.render === 'function';
}

/** Copies array entries recursively and preserves the identity of selected Snippets. */
export function captureRenderContent(
  value: RenderEmptyContent,
  options?: { omitSnippets: true; }
): RenderEmptyContent {
  if (Array.isArray(value)) {
    return value.map(child => captureRenderContent(child, options));
  }
  if (options?.omitSnippets && typeof value === 'function') {
    return undefined;
  }

  return value;
}

/** Converts search fields with the caller's separator and keeps opaque Snippets out of coercion. */
export function renderContentSearchText(
  value: unknown,
  { separator = ',', omitSnippets = false }: { separator?: string; omitSnippets?: boolean; } = {}
): string {
  const snippetText = omitSnippets ? '' : '[object Object]';
  if (!Array.isArray(value)) {
    return typeof value === 'function' ? snippetText : String(value);
  }

  const ancestors = new Set<readonly unknown[]>();
  return joinParts(value, separator);

  /** Keeps JavaScript array join order, including nullish fields and cyclic metadata arrays. */
  function joinParts(parts: readonly unknown[], delimiter: string): string {
    if (ancestors.has(parts)) {
      return '';
    }

    ancestors.add(parts);
    let text = '';
    const length = parts.length;
    for (let index = 0; index < length; index++) {
      if (index > 0) {
        text += delimiter;
      }
      const part = parts[index];
      if (part == null) {
        continue;
      }

      if (Array.isArray(part)) {
        text += joinParts(part, ',');
      }
      else {
        text += typeof part === 'function' ? snippetText : `${part}`;
      }
    }

    ancestors.delete(parts);
    return text;
  }
}

/** Matches the source label slot presence. True and arrays can keep an empty slot. */
export function hasContentSlot(value: RenderEmptyContent): boolean {
  return value != null && value !== false && value !== '';
}

/** A list is an authored section. Blank scalar strings keep the existing card behavior. */
export function hasRenderableSection(value: RenderEmptyContent): boolean {
  if (typeof value === 'string') {
    return Boolean(value.trim());
  }

  return value != null && value !== false;
}
