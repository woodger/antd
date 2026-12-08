import type { Page } from '@playwright/test';

/** Activates the visible preset and lets submission and popup effects settle. */
export async function chooseOwnerPreset(page: Page) {
  await page.getByText('Chosen preset', { exact: true }).click();
  await page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame++) {
      await new Promise(requestAnimationFrame);
    }
  });
}

/** Reads public callbacks, rendered editor text, and whether a panel remains open. */
export function readPresetOwner(page: Page) {
  return page.evaluate(() => {
    const host = document.getElementById('preset-owner-host');
    const fields = host?.querySelectorAll<HTMLInputElement>('input') ?? [];
    const tags = host?.querySelectorAll('.ant-picker-selection-item-content') ?? [];
    const popup = document.querySelector(
      '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):not([hidden]):not([inert])'
    );
    const log = document.getElementById('preset-owner-events')?.textContent ?? '[]';

    return {
      events: JSON.parse(log),
      fields: Array.from(fields, input => input.value),
      tags: Array.from(tags, span => span.textContent),
      open: Boolean(popup?.getClientRects().length),
      mounted: host !== null
    };
  });
}
