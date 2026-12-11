import { render } from 'svelte/server';
import Fixture from './TablePanelRenderProducerFixture.svelte';

/** Renders the bottom summary and its editor through the built Table. */
export function renderTablePanelProducer() {
  return render(Fixture, { props: { profile: 'bottom' } });
}
