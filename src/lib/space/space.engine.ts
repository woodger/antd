import type {
  SpaceContent,
  SpaceItem,
  SpaceOrientation,
  SpaceProps,
  SpaceSize
} from './space.types';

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
export function spaceHasContent(content: SpaceContent): boolean {
  // React.Children normalizes both booleans in null until inspection isReactRenderable.
  return content !== undefined
    && content !== null
    && typeof content !== 'boolean'
    && content !== '';
}
export function spaceEntries(
  items: SpaceProps['items'],
  children?: SpaceProps['children']
): SpaceItem[] {
  return (items ?? (children ? [children] : [])).map(
    (item, index) => typeof item === 'object' && item !== null
      ? { key: item.key === '' ? `index:${index}` : `key:${item.key}`, children: item.children }
      : { key: `index:${index}`, children: item }
  );
}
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
