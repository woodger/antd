import { render } from 'svelte/server';
import Fixture from './TableHeadingRenderProducerFixture.svelte';

/** Supplies the original title editor and sort button before hydration. */
export function renderHeadingProducer() {
  return render(Fixture);
}
