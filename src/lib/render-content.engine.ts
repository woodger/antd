// Copies renderable sequences for popup caches while Svelte owns state inside each Snippet.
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

/** A list is an authored section. Blank scalar strings keep the existing card behavior. */
export function hasRenderableSection(value: RenderEmptyContent): boolean {
  if (typeof value === 'string') {
    return Boolean(value.trim());
  }

  return value != null && value !== false;
}
