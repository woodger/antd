import { render } from 'svelte/server';
import type { DirectDestroyProfile } from '../popup/direct-destroy-driver';
import Fixture from './DirectDestroyFixture.svelte';

/** Serves the initial popup tree before any client-side visibility effects run. */
export function renderDirectDestroy(profile: DirectDestroyProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
