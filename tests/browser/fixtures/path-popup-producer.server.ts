import { render } from 'svelte/server';
import type { PathPopupFamily } from '../popup/path-popup-producer-driver';
import PathPopupProducerFixture from './PathPopupProducerFixture.svelte';

/** Supplies server markup containing the original menu and an authored editor. */
export function renderPathPopupProducer(family: PathPopupFamily) {
  return render(PathPopupProducerFixture, { props: { family, initialOpen: true } });
}
