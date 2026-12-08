import { render } from 'svelte/server';
import QRCodeComputedStatusFixture from './QRCodeComputedStatusFixture.svelte';
import type { QRDrawingType } from '../qr-code/qrcode-computed-status-driver';

/** Renders the built QRCode and its authored status control before hydration. */
export function renderComputedQRStatus(type: QRDrawingType) {
  const { head, body } = render(QRCodeComputedStatusFixture, { props: { type } });
  return { head, body };
}
