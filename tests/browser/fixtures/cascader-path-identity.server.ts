import { render } from 'svelte/server';
import Fixture, { type IdentityProfile } from './CascaderPathIdentityFixture.svelte';

/** Renders selected paths and the initially open popup without a DOM. */
export function renderIdentityFixture(profile: IdentityProfile) {
  return render(Fixture, { props: { profile, selected: true } });
}
