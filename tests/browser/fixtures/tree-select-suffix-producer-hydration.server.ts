import { render } from 'svelte/server';
import Fixture from './TreeSelectSuffixProducerFixture.svelte';

/** Renders the requested open field before the suffix receives client visibility. */
export function renderTreeSelectSuffixProducer() {
  return render(Fixture, { props: { profile: 'initial-open' } });
}
