import { render } from 'svelte/server';
import type { DropdownAnimationProfile } from '../dropdown/dropdown-animation-driver';
import Fixture from './DropdownAnimationFixture.svelte';

/** Renders the popup owners before browser-only motion setup. */
export function renderDropdownAnimation(profile: DropdownAnimationProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
