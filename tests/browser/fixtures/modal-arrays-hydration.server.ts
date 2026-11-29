import { render } from 'svelte/server';
import ModalArrayCase from './ModalArrayCase.svelte';
import type { ModalArrayProfile } from './modal-arrays.types';

/** Builds the initial authored slots in the closed native SSR shell. */
export function renderModalArrays(sample: ModalArrayProfile) {
  return render(ModalArrayCase, { props: { sample, initiallyOpen: true, draft: true } });
}
