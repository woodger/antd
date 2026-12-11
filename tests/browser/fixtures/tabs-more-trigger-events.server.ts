// Renders the trigger with the same options used by the browser comparison.
import { render } from 'svelte/server';
import type { TabsMoreTriggerEventProfile } from '../tabs/tabs-more-trigger-events-driver';
import Fixture from './TabsMoreTriggerEventsFixture.svelte';

/** Preserves the original button for the strict hydration test. */
export function renderTabsMoreTriggerEvents(profile: TabsMoreTriggerEventProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
