// Calculates visible tags by width or specified quantity. The rest of the records are used by the
// render prompt.
import type { SelectOmittedTag } from './select.types';

/** Rest doesn't rank when all tags are already placed. */
export function getResponsiveTagCount(widths: readonly number[], available: number, rest: number) {
  if (widths.reduce((sum, width) => sum + width, 0) <= available) {
    return widths.length;
  }

  let used = 0;
  for (let index = 0; index < widths.length; index++) {
    used += widths[index];
    if (used + rest > available) {
      return index;
    }
  }
  return widths.length;
}

/** Applies the source numeric slice and keeps tags reachable when the count is NaN. */
export function getVisibleTags<Tag>(tags: readonly Tag[], maxCount?: number) {
  return typeof maxCount === 'number' && !Number.isNaN(maxCount)
    ? tags.slice(0, maxCount) : tags;
}

/** Uses the visible boundary to build the original omitted records. */
export function getSelectTagOverflow<Value extends string | number, Label = string>(
  tags: readonly { value: Value; label: Label; disabled?: boolean; title?: unknown }[],
  maxCount?: number
) {
  const visible = getVisibleTags(tags, maxCount);
  const omitted: SelectOmittedTag<Value, Label>[] = tags.slice(visible.length).map(option => ({
    label: option.label, value: option.value, key: option.value, disabled: option.disabled,
    ...(Object.hasOwn(option, 'title') ? { title: option.title } : {})
  }));
  return { visible, omitted };
}
