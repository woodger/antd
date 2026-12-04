import { render } from 'svelte/server';
import type { OptionProducerProfile } from '../select/select-option-producer-driver';
import SelectOptionProducerFixture from './SelectOptionProducerFixture.svelte';

/** Renders the same control that the browser hydrates before showing its results. */
export function renderOptionProducer(profile: OptionProducerProfile) {
  return render(SelectOptionProducerFixture, { props: { profile } });
}
