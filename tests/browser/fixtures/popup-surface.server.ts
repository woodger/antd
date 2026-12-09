import { render } from 'svelte/server';
import type { PopupSurfaceProfile } from '../popup/popup-surface-driver';
import Fixture from './PopupSurfaceFixture.svelte';

/** Renders the initial owner and native trigger for strict package hydration. */
export function renderPopupSurface(profile: PopupSurfaceProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
