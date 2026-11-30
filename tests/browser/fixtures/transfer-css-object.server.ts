import { render } from 'svelte/server';
import TransferCssObjects from './TransferCssObjects.svelte';

/** Renders the Transfer style fixture before the browser attaches its handlers. */
export function renderTransferCssObjects() {
  return render(TransferCssObjects);
}
