import { render } from 'svelte/server';
import Fixture from './PopupMountHostFixture.svelte';

/** Renders the Popover and its destination in native server markup. */
export function renderPopupMountHost() {
  return render(Fixture, { props: { family: 'popover', start: 'open' } });
}
