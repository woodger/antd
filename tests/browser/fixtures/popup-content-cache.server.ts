// Renders the public package and the controlled cache fixture for strict hydration.
import { render } from 'svelte/server';
import type { PopupCacheCase } from '../popup/popup-content-cache-driver';
import Fixture from './PopupContentCacheFixture.svelte';

/** Returns the initial hidden markup and styles for the selected profile. */
export function renderPopupContentCache(profile: PopupCacheCase) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
