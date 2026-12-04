import { render } from 'svelte/server';
import type { OverlayProducerProfile } from '../popup/overlay-producer-driver';
import OverlayProducerFixture from './OverlayProducerFixture.svelte';

/** Produces the native hidden overlay shell that the client hydrates in place. */
export function renderOverlayProducer(profile: OverlayProducerProfile) {
  return render(OverlayProducerFixture, { props: { profile } });
}
