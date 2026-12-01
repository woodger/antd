// Shares the server rendering path between the package and strict hydration checks.
import { render } from 'svelte/server';
import Fixture, { type TabsDirectionProfile } from './TabsDirectionFixtures.svelte';

/** Returns the initial Tabs shell without browser APIs. */
export function renderTabsDirection(profile: TabsDirectionProfile) {
  return render(Fixture, { props: { profile } });
}
