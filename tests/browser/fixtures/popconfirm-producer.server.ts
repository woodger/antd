import { render } from 'svelte/server';
import type { ConfirmationProducerProfile } from '../popconfirm/popconfirm-producer-driver';
import ConfirmationProducerFixture from './ConfirmationProducerFixture.svelte';

/** Renders the built package with a trigger and a native closed shell. */
export function renderConfirmationProducer(profile: ConfirmationProducerProfile) {
  return render(ConfirmationProducerFixture, { props: { profile } });
}
