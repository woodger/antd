import { render } from 'svelte/server';
import Fixture from './AnchorContentFixtures.svelte';

/** Renders the package's recursive title slots before linking them to client events. */
export function renderAnchorContent(direction: 'vertical' | 'horizontal') {
  return render(Fixture, { props: { direction } });
}
