import { render } from 'svelte/server';
import Fixture from './PopupFormContextFixtures.svelte';

/** Serializes the trigger and any retained stand-alone popup before measuring its anchor. */
export function renderPopupFormContext(profile: string) {
  return render(Fixture, { props: { profile } });
}
