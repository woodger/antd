import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import { physicalSelectOption, physicalSelectPopup } from '../select-physical';
import reference from '../../reference/ant-design-pagination-size-layout-reference.json'
  with { type: 'json' };
import {
  readPaginationSizeLayoutFrame, snapshotPaginationSizeLayout
} from './pagination-size-layout-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

/** Opens the same public Pagination configuration as the source capture. */
async function openProfile(page: Page, profile: string, legacy = false) {
  const query = new URLSearchParams({ fixture: 'pagination-size-layout', profile });
  if (legacy) query.set('legacy', 'true');
  await page.goto('/?' + query);
}

for (const sample of reference.cases) {
  test(`Themed Pagination matches the source size changer for ${sample.id}`, async ({ page }) => {
    await openProfile(page, sample.id);

    await expect.poll(() => page.evaluate(snapshotPaginationSizeLayout)).toEqual(sample.initial);
  });
}

test('The page size selector follows a new label while its popup stays open', async ({ page }) => {
  const sample = reference.cases.find(item => item.id === 'updates-label');
  if (!sample?.edit) throw new Error('Missing source layout frames for the caption update');

  await openProfile(page, sample.id);
  const owner = page.locator('#pagination-size-layout');
  const editor = owner.getByRole('combobox');
  await editor.click();
  await editor.fill('en');

  await expect.poll(() => readPaginationSizeLayoutFrame(page)).toEqual(sample.edit.opened);
  const popup = physicalSelectPopup(owner);
  const oldEditor = await editor.elementHandle();
  const oldPopup = await popup.elementHandle();
  const oldOption = await physicalSelectOption(popup, { name: 'Twenty', exact: true }).elementHandle();

  await page.locator('#pagination-size-label').dispatchEvent('click');

  await expect.poll(() => readPaginationSizeLayoutFrame(page)).toEqual(sample.edit.updated);
  const option = physicalSelectOption(popup, { name: 'Twenty entries on every page', exact: true });
  expect(await editor.evaluate((node, original) => node === original, oldEditor)).toBe(true);
  expect(await popup.evaluate((node, original) => node === original, oldPopup)).toBe(true);
  expect(await option.evaluate((node, original) => node === original, oldOption)).toBe(true);

  await option.click();

  await expect.poll(() => readPaginationSizeLayoutFrame(page)).toEqual(sample.edit.chosen);
});

test('Legacy Pagination keeps the page size selector minimum with a short label', async ({ page }) => {
  await openProfile(page, 'short-label', true);

  await expect.poll(() => page.evaluate(snapshotPaginationSizeLayout))
    .toMatchObject({ slotWidth: 90, text: 'Ten', clipped: false });
});
