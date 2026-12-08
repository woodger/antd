// Renders the same controlled owner for the package and hydration checks.
import { render } from 'svelte/server';
import type { TabsMoreCompletionProfile } from '../tabs/tabs-more-completion-driver';
import Fixture from './TabsMoreCompletionFixture.svelte';

/** Publishes Tabs markup before the browser can deliver focus or motion events. */
export function renderTabsMoreCompletion(profile: TabsMoreCompletionProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
