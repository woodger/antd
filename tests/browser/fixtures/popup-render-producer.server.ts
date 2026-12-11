import { render } from 'svelte/server';
import type { PopupProducerProfile } from '../popup-render-producer-driver';
import Fixture from './PopupRenderProducerFixture.svelte';

/** Supplies the original controls before their computed popups mount. */
export function renderPopupProducer(profile: PopupProducerProfile) {
  const { body, head } = render(Fixture, { props: { profile } });
  return { body, head };
}
