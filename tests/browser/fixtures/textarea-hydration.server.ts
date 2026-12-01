import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import Fixture from './TextAreaHydrationFixture.svelte';

/** Renders the public editor and form before any browser runtime is involved. */
export function renderTextAreaHydration(props: ComponentProps<typeof Fixture>) {
  const { head, body } = render(Fixture, { props });
  return { head, body };
}
