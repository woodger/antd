import { render } from 'svelte/server';
import LayoutCssObjectFixtures from './LayoutCssObjectFixtures.svelte';

/** Renders the same layout profile used by the browser fixture. */
export function renderLayoutCssObjects(kind: 'flex' | 'space' | 'layout') {
  return render(LayoutCssObjectFixtures, { props: { kind } });
}
