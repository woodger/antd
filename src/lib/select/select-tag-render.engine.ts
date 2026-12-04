// Prepares the authored overflow content before the ordinary tag renderers run.
import type { RenderEmptyContent } from '../types';
import type { SelectTagRender } from './select.types';

/** rc-overflow evaluates the summary with any selection, even when all tags fit. */
export function resolveSelectTagView<Tag, Value extends string | number, Info>(
  tags: readonly Tag[],
  renderer: SelectTagRender<Value, Info> | undefined,
  label: RenderEmptyContent,
  hasSelection: boolean
) {
  const summary = renderer && typeof renderer !== 'function' && hasSelection
    ? renderer.render({
      label, value: undefined, index: undefined, disabled: false,
      closable: false, onClose: undefined, isMaxTag: true
    })
    : undefined;
  return { tags, summary };
}
