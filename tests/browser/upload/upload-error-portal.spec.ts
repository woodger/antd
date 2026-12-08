import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-upload-error-portal.json' with { type: 'json' };
import { test, expect } from '../test';

const rowSelector = '.ant-upload-list-item';
const popupSelector = '[data-ant-tooltip]';
test.use({ viewport: reference.reference.viewport });

/** Checks the real popup parent as well as its visible position and inherited fallback calls. */
function readTooltip(page: Page) {
  return page.evaluate(({ rowSelector, popupSelector }) => {
    const row = document.querySelector(rowSelector);
    const popup = document.querySelector(`${popupSelector}:popover-open`);
    const parent = popup?.parentElement;
    return {
      parent: parent?.matches('[data-error-wrapper]') ? 'item-render'
        : parent?.matches('[data-ant-upload-item-container]') ? 'row'
        : parent?.id === 'global-error-portal' ? 'provider' : null,
      placement: popup?.getAttribute('data-ant-placement') ?? null,
      above: Boolean(popup && row
        && popup.getBoundingClientRect().bottom <= row.getBoundingClientRect().top),
      message: popup?.querySelector<HTMLElement>('[data-ant-tooltip-container]')?.innerText ?? null,
      providerCalls: Number(document.getElementById('global-error-portal')?.dataset.calls)
    };
  }, { rowSelector, popupSelector });
}

for (const source of reference.cases) {
  test(`Upload error tooltip follows the ${source.profile} row`, async ({ page }) => {
    await page.goto('/?fixture=upload-error-portal&profile=' + source.profile);
    const row = page.locator(rowSelector);
    const popup = page.getByRole('tooltip');
    const input = page.locator('input[type=file]');
    const inputNode = await input.elementHandle();

    await row.hover();
    await expect(popup).toBeVisible();
    await expect.poll(() => readTooltip(page)).toEqual(source.open);
    expect(await popup.evaluate((node, selector) => {
      const description = document.querySelector(selector)?.getAttribute('aria-describedby');
      return description?.split(' ').includes(node.id);
    }, rowSelector)).toBe(true);
    const rowNode = await row.elementHandle();
    const popupNode = await popup.elementHandle();

    await page.getByRole('button', { name: 'Update error', exact: true }).dispatchEvent('click');

    await expect.poll(() => readTooltip(page)).toEqual(source.updated);
    expect(await row.evaluate((node, previous) => node === previous, rowNode)).toBe(source.sameRow);
    expect(await popup.evaluate((node, previous) => node === previous, popupNode))
      .toBe(source.samePopup);

    await page.getByRole('button', { name: 'Mark ready', exact: true }).dispatchEvent('click');

    await expect(page.locator(popupSelector)).toHaveCount(0);
    await expect.poll(() => readTooltip(page)).toEqual(source.ready);
    expect(await input.evaluate((node, previous) => node === previous, inputNode)).toBe(true);

    await page.getByRole('button', { name: 'Restore error', exact: true }).click();
    await row.hover();
    await expect.poll(() => readTooltip(page)).toEqual(source.reopened);

    await page.getByRole('button', { name: 'Unmount upload', exact: true }).dispatchEvent('click');

    await expect(row).toHaveCount(0);
    await expect(page.locator(popupSelector)).toHaveCount(0);
    await expect.poll(() => readTooltip(page)).toEqual(source.unmounted);
  });
}
