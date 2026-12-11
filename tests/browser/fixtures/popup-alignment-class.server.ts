// Prepares the retained class and hidden popup for the package hydration check.
import { render } from 'svelte/server';
import type { AlignmentClassProfile } from '../popup/popup-alignment-class-driver';
import Fixture from './PopupAlignmentClassFixture.svelte';

/** Returns the initial markup before the browser can measure the trigger. */
export function renderPopupAlignmentClass(profile: AlignmentClassProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
