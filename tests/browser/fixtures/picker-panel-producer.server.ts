import { render } from 'svelte/server';
import PickerPanelProducerFixture from './PickerPanelProducerFixture.svelte';
import { pickerPanelProducerCases } from './picker-panel-producer-cases';

/** Supplies the actual built picker's open panel for strict hydration. */
export function renderPickerPanelProducer(id: string) {
  const profile = pickerPanelProducerCases.find(candidate => candidate.id === id);
  if (!profile) {
    throw new Error('Unknown picker panel case ' + id);
  }
  return render(PickerPanelProducerFixture, { props: { profile, initiallyOpen: true } });
}
