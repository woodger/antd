import { render } from 'svelte/server';
import ButtonContentCase from './ButtonContentCase.svelte';
import type { ButtonContentProfile } from './button-content.types';

/** Produces the package's SSR action before any client code can attach. */
export function renderButtonContent(sample: ButtonContentProfile) {
  return render(ButtonContentCase, { props: { sample } });
}
