// Prepares the package markup before the trigger can be measured by a browser.
import { render } from 'svelte/server';
import type { PopupStretchProfile } from '../popup/popup-stretch-driver';
import Fixture from './PopupStretchFixture.svelte';

/** Supplies the same initial state to package and strict hydration tests. */
export function renderPopupStretch(profile: PopupStretchProfile, initialOpen = false) {
  const { head, body } = render(Fixture, { props: { profile, initialOpen } });
  return { head, body };
}
