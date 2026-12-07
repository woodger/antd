import { render } from 'svelte/server';
import CascaderProducersFixture from './CascaderProducersFixture.svelte';

/** Renders both the selected label and the initially open popup for strict hydration. */
export function renderCascaderProducers() {
  return render(CascaderProducersFixture, { props: { mode: 'single', initialOpen: true } });
}
