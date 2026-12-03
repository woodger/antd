import { render } from 'svelte/server';
import Fixture, { type SelectPlaceholderProfile } from './SelectPlaceholderFixture.svelte';

/** Renders the same public Select that the browser hydrates. */
export function renderSelectPlaceholder(profile: SelectPlaceholderProfile) {
  return render(Fixture, { props: { profile } });
}
