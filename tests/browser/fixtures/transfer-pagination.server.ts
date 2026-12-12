import { render } from 'svelte/server';
import TransferPaginationFixture from './TransferPaginationFixture.svelte';

/** Supplies both controlled page editors before any client effects run. */
export function renderTransferPagination() {
  return render(TransferPaginationFixture);
}
