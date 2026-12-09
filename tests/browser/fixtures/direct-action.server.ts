import { render } from 'svelte/server';
import type { DirectActionProfile } from '../popup/direct-action-driver';
import Fixture from './DirectActionFixture.svelte';

/** Produces the trigger before its event listeners are attached. */
export function renderDirectAction(profile: DirectActionProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
