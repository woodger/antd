import { render } from 'svelte/server';
import OverlayContentCase from './OverlayContentCase.svelte';
import type { OverlayContentProfile } from './overlay-content.types';

/** Renders the public package's hidden panel and existing trigger before hydration. */
export function renderOverlayContent(sample: OverlayContentProfile) {
  return render(OverlayContentCase, { props: { sample } });
}
