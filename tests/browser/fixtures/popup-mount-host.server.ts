import { render } from 'svelte/server';
import Fixture from './PopupMountHostFixture.svelte';

/** Renders an initially open popup and its destination in native server markup. */
export function renderPopupMountHost(family: string, start = 'open') {
  return render(Fixture, { props: { family, start } });
}
