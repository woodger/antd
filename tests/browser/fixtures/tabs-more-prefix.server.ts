// Uses the packaged Tabs props in both the server render and hydration fixture.
import { render } from 'svelte/server';
import Fixture, { type MorePrefixPhase } from './TabsMorePrefixFixtures.svelte';

/** Renders the controlled trigger and deferred popup with its initial prefix. */
export function renderTabsMorePrefix(initialPhase: MorePrefixPhase = 'alpha') {
  return render(Fixture, { props: { initiallyOpen: true, initialPhase } });
}
