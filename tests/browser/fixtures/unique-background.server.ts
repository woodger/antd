import { render } from 'svelte/server';
import type { UniqueBackgroundProfile } from '../popup/unique-background-driver';
import Fixture from './UniqueBackgroundFixture.svelte';

/** Renders the trigger tree before any shared background has been acquired. */
export function renderUniqueBackground(profile: UniqueBackgroundProfile) {
  const { head, body } = render(Fixture, { props: { profile } });
  return { head, body };
}
