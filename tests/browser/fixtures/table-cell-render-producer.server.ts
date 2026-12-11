import { render } from 'svelte/server';
import Fixture from './TableCellRenderProducerFixture.svelte';

/** Renders the initial virtual window with its authored field for strict hydration. */
export function renderTableCellProducer() {
  return render(Fixture, { props: { virtual: true } });
}
