import { render } from 'svelte/server';
import InputNativeResetFixtures from './InputNativeResetFixtures.svelte';

/** Renders the bound field with the same SSR runtime as the Vite fixture. */
export function renderInputNativeReset(profile: string) {
  const { head, body } = render(InputNativeResetFixtures, {
    props: { profile, controlled: true }
  });

  return { head, body };
}
