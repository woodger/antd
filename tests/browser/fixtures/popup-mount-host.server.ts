import { render } from 'svelte/server';
import Fixture from './PopupMountHostFixture.svelte';

/** Renders an initially open popup and its destination in native server markup. */
export function renderPopupMountHost(family: string, start = 'open', selection?: string) {
  return render(Fixture, { props: { family, start, selection } });
}
