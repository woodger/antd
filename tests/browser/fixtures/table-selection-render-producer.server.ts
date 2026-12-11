import { render } from 'svelte/server';
import Fixture from './TableSelectionRenderProducerFixture.svelte';

/** Renders the same selection inputs before strict hydration of the virtual table. */
export function renderSelectionProducer() {
  return render(Fixture, { props: { profile: 'virtual-tree' } });
}
