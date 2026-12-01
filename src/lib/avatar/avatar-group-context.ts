// Carries the current Group defaults to authored Avatars, including those mounted in a popup.
import { getContext, setContext } from 'svelte';
import type { AvatarShape, AvatarSize } from './avatar.types';

interface AvatarGroupContext {
  readonly size?: AvatarSize;
  readonly shape?: AvatarShape;
}

const groupKey = Symbol('ant-avatar-group');

/** Publishes reactive getters without taking a snapshot of the owning Group's props. */
export function provideAvatarGroup(context: AvatarGroupContext) {
  setContext(groupKey, context);
}

/** Standalone Avatars resolve their size and shape without any Group defaults. */
export function useAvatarGroup() {
  return getContext<AvatarGroupContext | undefined>(groupKey);
}
