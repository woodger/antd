// Supplies the packaged Descriptions markup used by the strict hydration cases.
import { render } from 'svelte/server';
import Fixture from './DescriptionsContentFixtures.svelte';

/** Renders one layout with the same props passed to the client. */
export function renderDescriptionsContent(sample: number) {
  return render(Fixture, { props: { sample } });
}
