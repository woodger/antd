import { render } from 'svelte/server';
import Fixture from './SpaceContentFixtures.svelte';

/** Renders the nested positions and Compact edge classes before the client attaches. */
export function renderSpaceContent(direction: 'ltr' | 'rtl') {
  return render(Fixture, { props: { direction } });
}
