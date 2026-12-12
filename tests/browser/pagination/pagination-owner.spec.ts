import type { Page } from '@playwright/test';
import { test, expect } from '../test';
import reference from '../../reference/ant-design-pagination-owner-reference.json'
  with { type: 'json' };

test.use({ viewport: { width: 1000, height: 720 } });

/** Selects the callback-owner scenario before any page or size action. */
async function open(page: Page, profile: string) {
  await page.goto('/?fixture=pagination-owner');
  await page.getByRole('combobox', { name: 'Owner action', exact: true }).selectOption(profile);
  return page.locator('#pagination-owner-fixture');
}

for (const { profile, frames, errors } of reference.cases) {
  test('Pagination completes a size action during ' + profile, async ({ page }) => {
    const fixture = await open(page, profile);
    const control = fixture.getByRole('combobox', { name: 'Page size', exact: true });
    const pager = fixture.locator('.ant-pagination');
    const received = fixture.locator('#pagination-owner-events');
    const events: unknown[][] = [];

    expect(errors).toEqual([]);
    for (const frame of frames) {
      if (profile === 'custom-remove') {
        await fixture.getByRole('button', { name: 'Choose twenty', exact: true }).click();
      }
      else {
        await control.click();
        await page.getByRole('option', { name: frame.label, exact: true }).click();
      }

      const callbacks: unknown[][] = [...frame.callbacks];
      if (profile !== 'custom-remove') {
        const [, version, , size] = frame.callbacks[0];
        callbacks.splice(2, 0, ['value', version, size]);
      }
      events.push(...callbacks);

      await expect(received).toHaveText(JSON.stringify(events));
      if (frame.mounted) {
        await expect(pager.locator('[aria-current="page"]')).toHaveText(frame.page ?? '');
        await expect(pager.locator('.ant-select-content')).toHaveText(frame.size ?? '');
        await expect(control).toHaveAttribute('aria-expanded', 'false');
        await expect(control).toBeFocused();
      }
      else {
        await expect(pager).toHaveCount(0);
        await expect(page.getByRole('listbox')).toHaveCount(0);
      }
    }
  });
}

test('Pagination can unmount while choosing a filtered size', async ({ page }) => {
  const fixture = await open(page, 'remove');
  const control = fixture.getByRole('combobox', { name: 'Page size', exact: true });
  await control.click();
  await control.fill('Twen');

  const choices = page.getByRole('listbox').getByRole('option');
  await expect(choices).toHaveText(['Twenty']);
  await expect(control).toBeFocused();
  await choices.click();

  await expect(control).toHaveCount(0);
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(fixture.locator('#pagination-owner-events')).toHaveText(JSON.stringify([
    ['size', 0, 13, 20],
    ['page', 0, 10, 20],
    ['value', 0, 20],
    ['select-change', 0, 20, 'twenty'],
    ['select', 0, 20, 'twenty']
  ]));
});

test('Pagination keeps the page callback that started before a function binding updates', async ({ page }) => {
  const fixture = await open(page, 'bind-page');
  const next = fixture.locator('[data-ant-pagination-next]').getByRole('button');
  const log = fixture.locator('#pagination-owner-events');

  await next.click();
  await expect(log).toHaveText(JSON.stringify([['page', 0, 14, 10]]));

  await next.click();
  await expect(log).toHaveText(JSON.stringify([['page', 0, 14, 10], ['page', 1, 15, 10]]));
});

test('Pagination keeps both pager callbacks through a page-size binding update', async ({ page }) => {
  const fixture = await open(page, 'bind-size');
  await fixture.getByRole('combobox', { name: 'Page size', exact: true }).click();
  await page.getByRole('option', { name: 'Twenty', exact: true }).click();

  await expect(fixture.locator('#pagination-owner-events')).toHaveText(JSON.stringify([
    ['size', 0, 13, 20],
    ['page', 0, 10, 20],
    ['value', 0, 20],
    ['select-change', 0, 20, 'twenty'],
    ['select', 0, 20, 'twenty']
  ]));
});

test('Pagination completes both writes when the size binding removes the pager', async ({ page }) => {
  const fixture = await open(page, 'bind-size-remove');
  await fixture.getByRole('combobox', { name: 'Page size', exact: true }).click();
  await page.getByRole('option', { name: 'Twenty', exact: true }).click();

  await expect(fixture.locator('.ant-pagination')).toHaveCount(0);
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(fixture.locator('#pagination-owner-events')).toHaveText(JSON.stringify([
    ['bind-size', 20],
    ['bind-current', 10],
    ['size', 0, 13, 20],
    ['page', 0, 10, 20],
    ['value', 0, 20],
    ['select-change', 0, 20, 'twenty'],
    ['select', 0, 20, 'twenty']
  ]));
});
