import { render } from 'svelte/server';
import type { TransferRichContentProfile } from '../transfer/transfer-rich-content-driver';
import TransferRichContentFixture from './TransferRichContentFixture.svelte';

/** Returns the content that the browser hydrates in place. */
export function renderTransferRichContent(profile: TransferRichContentProfile) {
  return render(TransferRichContentFixture, { props: { profile } });
}
