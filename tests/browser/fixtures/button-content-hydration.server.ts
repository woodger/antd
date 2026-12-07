import { render } from 'svelte/server';
import ButtonContentCase from './ButtonContentCase.svelte';
import ButtonSpacingFixture from './ButtonSpacingFixture.svelte';
import type { ButtonContentProfile } from './button-content.types';

/** Produces the package's SSR action before any client code can attach. */
export function renderButtonContent(sample: ButtonContentProfile) {
  return render(ButtonContentCase, { props: { sample } });
}

/** Renders the opaque caption's two authored nodes before it can acquire spacing in the browser. */
export function renderButtonSpacing() {
  return render(ButtonSpacingFixture);
}
