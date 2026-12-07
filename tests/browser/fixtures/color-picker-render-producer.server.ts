import { render } from 'svelte/server';
import Fixture from './ColorPickerRenderProducerFixture.svelte';

/** Supplies the open palette, including the authored controls, for strict hydration. */
export function renderColorProducer() {
  return render(Fixture, { props: { panel: 'original', initiallyOpen: true } });
}
