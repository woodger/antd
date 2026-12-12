// Space resolves direction, gap and content eligibility. The component owns separator markup.

import type {
  SpaceContent,
  SpaceItem,
  SpaceOrientation,
  SpaceProps,
  SpaceSize
} from './space.types';

type SpaceEntry = NonNullable<SpaceProps['items']>[number];

// Prefer an explicit orientation over the layout fallback.
export function spaceOrientation(
  orientation?: SpaceOrientation,
  vertical?: boolean
): SpaceOrientation {
  if (orientation === 'horizontal' || orientation === 'vertical') {
    return orientation;
  }
  if (typeof vertical === 'boolean') {
    return vertical ? 'vertical' : 'horizontal';
  }
  return 'horizontal';
}
// Follow child normalization for booleans while keeping renderable scalar content.
export function spaceHasContent(content: SpaceContent): boolean {
  // React.Children normalizes both booleans in null until inspection isReactRenderable.
  return content !== undefined
    && content !== null
    && typeof content !== 'boolean'
    && content !== '';
}
/** Flattens authored positions before assigning keys to unkeyed entries. */
export function spaceEntries(
  items: SpaceProps['items'],
  children?: SpaceProps['children']
): SpaceItem[] {
  const entries: SpaceItem[] = [];
  const content = items ?? (children == null ? [] : [children]);

  /** A keyed descriptor remains one position even when its content has several parts. */
  function append(group: readonly SpaceEntry[]) {
    for (const item of group) {
      if (isEntryGroup(item)) {
        append(item);
        continue;
      }

      const position = `index:${entries.length}`;
      if (typeof item === 'object' && item !== null) {
        const key = item.key === '' ? position : `key:${item.key}`;
        entries.push({ key, children: item.children });
      }
      else {
        entries.push({ key: position, children: item });
      }
    }
  }

  append(content);
  return entries;
}

/** Narrows readonly item arrays as well as ordinary arrays. */
function isEntryGroup(entry: SpaceEntry): entry is readonly SpaceEntry[] {
  return Array.isArray(entry);
}

// Map horizontal and vertical spacing to column and row gaps.
export function spaceGap(
  size: SpaceProps['size'] = 'small',
  prefix = 'ant-space'
): {
  classes: string[];
  style: { columnGap?: number; rowGap?: number; };
} {
  const [horizontal, vertical] = Array.isArray(size) ? size : [size, size];
  const classes: string[] = [];
  const style: { columnGap?: number; rowGap?: number; } = {};
  // Resolve spacing per axis, including named sizes.
  function axis(value: SpaceSize, direction: 'row' | 'col') {
    if (['small', 'medium', 'large'].includes(String(value))) {
      classes.push(`${prefix}-gap-${direction}-${value}`);
    }
    else if (typeof value === 'number' && value && !Number.isNaN(value)) {
      const property = direction === 'col' ? 'columnGap' : 'rowGap';
      style[property] = value;
    }
  }
  axis(horizontal, 'col');
  axis(vertical, 'row');
  return { classes, style };
}
