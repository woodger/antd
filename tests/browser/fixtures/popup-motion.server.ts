import { render } from 'svelte/server';
import type { MotionEntry, PopupMotionProfile } from '../popup/popup-motion-driver';
import Fixture from './PopupMotionFixture.svelte';

/** Renders the same fixture used for hydration and reports any premature callbacks. */
export function renderPopupMotion(profile: PopupMotionProfile, onEmit?: (entry: MotionEntry) => void) {
  const { body, head } = render(Fixture, { props: { profile, onEmit } });
  return { body, head };
}
