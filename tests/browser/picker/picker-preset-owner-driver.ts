import type { Page } from '@playwright/test';

/** Activates the visible preset and lets submission and popup effects settle. */
export async function chooseOwnerPreset(page: Page) {
  await page.getByText('Chosen preset', { exact: true }).click();
  await waitForSubmission(page);
}

/** Activates Today or Now with an editor focused and records each confirmed field. */
export async function chooseOwnerCurrentTime(page: Page, count: number) {
  await page.locator('#preset-owner-host input').first().click();
  const button = page.locator('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)')
    .locator('.ant-picker-now-btn, [data-picker-current]');
  const frames = [];

  for (let index = 0; index < count; index++) {
    await button.evaluate((node: HTMLElement) => node.click());
    await waitForSubmission(page);
    const frame = await readPresetOwner(page, true);
    frames.push(frame);
    if (!frame.open) break;
  }

  return frames;
}

/** Waits for focus and popup effects from the current action. */
function waitForSubmission(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame++) {
      await new Promise(requestAnimationFrame);
    }
  });
}

/** Reads public callbacks, rendered editor text, and whether a panel remains open. */
export function readPresetOwner(page: Page, includeFocus = false) {
  return page.evaluate(includeFocus => {
    const host = document.getElementById('preset-owner-host');
    const fields = Array.from(host?.querySelectorAll('input') ?? []);
    const tags = host?.querySelectorAll('.ant-picker-selection-item-content') ?? [];
    const popup = document.querySelector(
      '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):not([hidden]):not([inert])'
    );
    const log = document.getElementById('preset-owner-events')?.textContent ?? '[]';
    const focused = includeFocus ? fields.findIndex(input => input === document.activeElement) : undefined;

    return {
      events: JSON.parse(log),
      fields: fields.map(input => input.value),
      tags: Array.from(tags, span => span.textContent),
      open: Boolean(popup?.getClientRects().length),
      mounted: host !== null,
      ...(includeFocus ? { focused } : {})
    };
  }, includeFocus);
}
