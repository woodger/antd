import { render } from 'svelte/server';
import PickerCellProducerFixture from './PickerCellProducerFixture.svelte';

/** Supplies the open calendar containing both the original and the produced cells. */
export function renderPickerCellProducer() {
  return render(PickerCellProducerFixture, { props: { family: 'date', initiallyOpen: true } });
}
