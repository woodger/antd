import { render } from 'svelte/server';
import Fixture from './TableExpansionRenderProducerFixture.svelte';

/** Supplies the original toggle and hidden detail nodes before hydration. */
export function renderExpansionProducer() {
  return render(Fixture, { props: { profile: 'retained' } });
}
