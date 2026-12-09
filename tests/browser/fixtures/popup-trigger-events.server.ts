import { render } from 'svelte/server';
import type { PopupTriggerEventProfile } from '../popup/popup-trigger-events-driver';
import Fixture from './PopupTriggerEventsFixture.svelte';

/** Renders the original trigger so hydration can verify its identity and existing focus. */
export function renderPopupTriggerEvents(profile: PopupTriggerEventProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
