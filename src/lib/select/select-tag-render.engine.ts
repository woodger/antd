// Prepares the authored overflow content before the ordinary tag renderers run.
import type { RenderEmptyContent } from '../types';
import type { SelectTagRender } from './select.types';

/** Distinguishes the producer descriptor from Snippets and literal renderable content. */
export function isSelectTagPlaceholderProducer<Placeholder>(
  placeholder: Placeholder
): placeholder is Extract<Placeholder, { render: unknown; }> {
  return placeholder !== null && typeof placeholder === 'object' && 'render' in placeholder;
}

/** Rich and empty overflow content do not produce a native tooltip. */
export function getSelectTagPlaceholderTitle(label: RenderEmptyContent) {
  return typeof label === 'string' || typeof label === 'number' ? String(label) : undefined;
}

/** rc-overflow evaluates the summary with any selection, even when all tags fit. */
export function resolveSelectTagView<Tag, Value extends string | number, Info>(
  tags: readonly Tag[],
  renderer: SelectTagRender<Value, Info> | undefined,
  getLabel: () => RenderEmptyContent,
  hasSelection: boolean
) {
  if (!hasSelection) {
    return { tags, label: undefined, summary: undefined };
  }

  const label = getLabel();
  const summary = renderer && typeof renderer !== 'function'
    ? renderer.render({
      label, value: undefined, index: undefined, disabled: false,
      closable: false, onClose: undefined, isMaxTag: true
    })
    : undefined;
  return { tags, label, summary };
}
