import { render } from 'svelte/server';
import type { CheckableOwnerProfile } from '../checkable-owner-driver';
import StandaloneCheckableOwnerFixture from './StandaloneCheckableOwnerFixture.svelte';

/** Produces the native inputs before the client attaches its bindings. */
export function renderStandaloneCheckableOwner(profile: CheckableOwnerProfile) {
  return render(StandaloneCheckableOwnerFixture, { props: { profile } });
}
