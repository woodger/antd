// Reads cover content and interaction from the published React and Svelte packages.
import type { Page } from '@playwright/test';

export const qrStatusViewport = { width: 900, height: 600 };
export const qrDrawingTypes = ['canvas', 'svg'] as const;
export type QRDrawingType = typeof qrDrawingTypes[number];
export const qrStatuses = ['active', 'expired', 'loading', 'scanned'] as const;
export const qrStatusLocale = {
  initial: { expired: 'Code expired', refresh: 'Renew code', scanned: 'Code scanned' },
  updated: { expired: 'Code timed out', refresh: 'Renew now', scanned: 'Scan confirmed' }
};

/** Reads the cover separately from the drawing, including an intentionally empty cover. */
function readCover(page: Page) {
  return page.locator('#computed-qr').evaluate(root => {
    const cover = root.querySelector('.ant-qrcode-cover');
    return cover ? cover.textContent?.trim() ?? '' : null;
  });
}

/** Updates the owner, checks focus and identity, then exercises the current refresh handler. */
export async function observeComputedQRStatus(page: Page, type: QRDrawingType) {
  const root = page.locator('#computed-qr');
  const drawing = root.locator(type);
  const cover = root.locator('.ant-qrcode-cover');
  const status = page.getByLabel('Computed QR status', { exact: true });
  const refresh = cover.getByRole('button');
  const originalDrawing = await drawing.elementHandle();
  const originalButton = await refresh.elementHandle();

  try {
    await refresh.focus();
    const expired = await readCover(page);

    await page.getByRole('button', { name: 'Update QR copy and action', exact: true })
      .evaluate((node: HTMLButtonElement) => node.click());
    const updated = cover.getByRole('button', { name: qrStatusLocale.updated.refresh, exact: true });
    await updated.waitFor();
    const localized = await readCover(page);
    const button = await updated.evaluate((node, original) => ({
      focused: node === document.activeElement,
      retained: node === original
    }), originalButton);

    await updated.press('Enter');
    await cover.waitFor({ state: 'detached' });
    const active = await readCover(page);

    await status.selectOption('loading');
    await cover.waitFor({ state: 'attached' });
    const loading = await readCover(page);

    await status.selectOption('scanned');
    const scanned = await readCover(page);
    const retainedDrawing = await drawing.evaluate((node, original) => node === original, originalDrawing);
    const events = await page.locator('#computed-qr-events').textContent();

    return { expired, localized, button, active, loading, scanned, retainedDrawing, events };
  }
  finally {
    await originalButton?.dispose();
    await originalDrawing?.dispose();
  }
}
