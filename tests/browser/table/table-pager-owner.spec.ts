import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-table-pager-owner-reference.json'
  with { type: 'json' };

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Installs a fresh owner before the first page or size action. */
async function open(page: Page, profile: string) {
  await page.goto('/?fixture=table-pager-owner');
  await page.getByRole('combobox', { name: 'Pager owner action', exact: true }).selectOption(profile);
  return page.locator('#table-pager-owner-fixture');
}

/** Exercises one of the two real nested pagers. */
async function act(page: Page, fixture: Locator, step: string) {
  const [edge, action] = step.split('-');
  const pagers = fixture.locator('.ant-pagination');
  const pager = edge === 'top' ? pagers.first() : pagers.last();
  if (action === 'size') {
    await pager.getByRole('combobox', { name: 'Rows per page', exact: true }).click();
    await page.getByRole('option', { name: '4 / page', exact: true }).click();
    return;
  }

  await pager.locator('[data-ant-pagination-prev]').getByRole('button').click();
}

/** Reads the committed UI and the callback arguments independently. */
function snapshot(fixture: Locator) {
  return fixture.evaluate(root => ({
    mounted: Boolean(root.querySelector('.ant-table-wrapper')),
    pages: [...root.querySelectorAll('.ant-pagination [aria-current="page"]')]
      .map(element => element.textContent),
    rows: [...root.querySelectorAll('tbody tr[data-row-key]')]
      .map(element => element.getAttribute('data-row-key')),
    callbacks: JSON.parse(root.querySelector('#pager-owner-events')?.textContent ?? '[]')
  }));
}

for (const { profile, frames, errors } of reference.cases) {
  test('Table reports the original pagination request during ' + profile, async ({ page }) => {
    const fixture = await open(page, profile);
    const callbacks: unknown[][] = [];
    expect(errors).toEqual([]);

    for (const { step, callbacks: next, ...state } of frames) {
      await act(page, fixture, step);
      callbacks.push(...next);
      await expect.poll(() => snapshot(fixture)).toEqual({ ...state, callbacks });
    }

    if (profile === 'disable-on-size') {
      const editors = fixture.getByRole('combobox', { name: 'Rows per page' });
      await expect(editors).toHaveCount(2);
      for (const editor of await editors.all()) {
        await expect(editor).toBeDisabled();
      }
    }
    if (profile.startsWith('remove-')) {
      await expect(fixture.locator('#pager-owner-state')).toHaveText('3:2');
      await expect(page.getByRole('listbox')).toHaveCount(0);
    }
  });
}

for (const profile of ['replace-in-binding', 'remove-in-binding']) {
  test('Table retains the pagination request during ' + profile, async ({ page }) => {
    const source = profile === 'replace-in-binding' ? 'replace-on-size' : 'remove-on-size';
    const original = reference.cases.find(entry => entry.profile === source);
    if (!original) throw new Error('Missing the corresponding pagination action');
    const fixture = await open(page, profile);
    const { step, ...state } = original.frames[0];

    await act(page, fixture, step);

    await expect.poll(() => snapshot(fixture)).toEqual(state);
    await expect(fixture.locator('#pager-owner-state')).toHaveText(
      profile === 'remove-in-binding' ? '2:2' : '2:4'
    );
  });
}
