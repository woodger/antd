import { render } from 'svelte/server';
import PickerTagProducerFixture from './PickerTagProducerFixture.svelte';

/** Serializes the authored buttons with the multiple picker's server markup. */
export function renderPickerTagProducer() {
  return render(PickerTagProducerFixture, { props: { family: 'date' } });
}
