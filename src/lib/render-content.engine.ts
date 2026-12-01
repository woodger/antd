// Determines slot presence and copies cached content while retaining Snippet identity.
import type { RenderEmptyContent } from './types';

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
