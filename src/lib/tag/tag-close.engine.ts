// Tag inherits individual close settings and shows no control until a layer enables it.
import { pickCloseButtonAttributes } from '../close-button-attributes';
import type { TagCloseConfig, TagConfig, TagProps } from './tag.types';

/** Distinguishes an omitted layer from one that explicitly hides the control. */
function getCloseConfig({ closable, closeIcon }: Pick<TagProps, 'closable' | 'closeIcon'>) {
  if (!closable && (closable === false || closeIcon === false || closeIcon === null)) {
    return false;
  }
  if (closable == null && closeIcon == null) {
    return null;
  }

  const result: TagCloseConfig = {
    closeIcon: typeof closeIcon !== 'boolean' && closeIcon != null ? closeIcon : undefined
  };
  if (closable && typeof closable === 'object') Object.assign(result, closable);
  return result;
}

/** Undefined icon means default glyph; boolean from object config leaves an empty control. */
export function getTagClose(
  props: Pick<TagProps, 'closable' | 'closeIcon'>,
  context?: Pick<TagConfig, 'closable' | 'closeIcon'>
) {
  const local = getCloseConfig(props);
  const parent = context ? getCloseConfig(context) : null;
  const merged: TagCloseConfig = {};
  const enabled = local !== false && (local !== null || parent !== false && parent !== null);

  if (enabled) {
    for (const record of [parent, local]) {
      if (!record) continue;
      for (const [name, value] of Object.entries(record)) {
        if (value !== undefined) Object.assign(merged, { [name]: value });
      }
    }
  }

  return {
    visible: enabled && merged.closeIcon !== null,
    icon: merged.closeIcon,
    attributes: pickCloseButtonAttributes(merged, 'aria')
  };
}
