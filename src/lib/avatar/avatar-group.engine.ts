// Splits keyed data or authored children into visible and overflow members.
import type { RenderEmptyContent } from '../types';
import type { AvatarGroupKey } from './avatar-group.types';

export interface AvatarGroupChild {
  key: number;
  content: RenderEmptyContent;
}

// Keeps the first entry for each key. A valid maxCount sets the boundary between avatars and the
// overflow list.
export function getAvatarGroupItems<Item extends { key: AvatarGroupKey; }>(
  items: readonly Item[],
  maxCount?: number
) {
  const seen = new Set<AvatarGroupKey>();
  const unique = items.filter(item => {
    if (seen.has(item.key)) {
      return false;
    }

    seen.add(item.key);
    return true;
  });
  const limit = maxCount !== undefined && Number.isFinite(maxCount) && maxCount > 0
    ? Math.max(1, Math.trunc(maxCount))
    : unique.length;
  return { visible: unique.slice(0, limit), hidden: unique.slice(limit) };
}

/** Flattens the authored children and gives each member its original position as a key. */
export function getAvatarGroupChildren(children: RenderEmptyContent): AvatarGroupChild[] {
  const entries: AvatarGroupChild[] = [];
  appendChildren(entries, children);
  return entries;
}

/** Source Children traversal skips absent values and booleans. It keeps strings and zero. */
function appendChildren(entries: AvatarGroupChild[], child: RenderEmptyContent) {
  if (Array.isArray(child)) {
    for (const entry of child) {
      appendChildren(entries, entry);
    }
    return;
  }

  if (child != null && typeof child !== 'boolean') {
    entries.push({ key: entries.length, content: child });
  }
}
