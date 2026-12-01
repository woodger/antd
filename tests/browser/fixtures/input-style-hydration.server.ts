import { render } from 'svelte/server';
import InputStyleFixtures from './InputStyleFixtures.svelte';

/** Renders the styled field through the Vite server's Svelte runtime. */
export function renderInputStyle(profile: string) {
  const { head, body } = render(InputStyleFixtures, { props: { profile } });

  return { head, body };
}
