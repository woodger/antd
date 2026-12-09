import { render } from 'svelte/server';
import type { DirectPlacementProfile } from '../popup/direct-placement-driver';
import Fixture from './DirectPlacementFixture.svelte';

/** Renders the trigger before layout so the strict hydration test can use the same anchor. */
export function renderDirectPlacement(profile: DirectPlacementProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
