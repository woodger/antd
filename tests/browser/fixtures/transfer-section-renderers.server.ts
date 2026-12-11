import { render } from 'svelte/server';
import type { TransferSectionProfile } from '../transfer/transfer-section-renderers-driver';
import TransferSectionRenderersFixture from './TransferSectionRenderersFixture.svelte';

/** Готовит страницу с теми же исходными данными, которые принимает клиентская гидратация. */
export function renderTransferSectionRenderers(profile: TransferSectionProfile) {
  return render(TransferSectionRenderersFixture, { props: { profile } });
}
