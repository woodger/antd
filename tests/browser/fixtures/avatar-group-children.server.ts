import { render } from 'svelte/server';
import Fixture from './AvatarGroupChildrenFixtures.svelte';

/** Renders the package's authored group before the browser attaches its child handlers. */
export function renderAvatarGroup(id: string) {
  return render(Fixture, { props: { id } });
}
