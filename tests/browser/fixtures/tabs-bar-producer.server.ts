import { render } from 'svelte/server';
import Fixture from './TabsBarProducerFixture.svelte';

/** Supplies the wrapped bar and active panel before strict hydration. */
export function renderTabsBarProducer() {
  const { body, head } = render(Fixture);
  return { body, head };
}
