import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-table-filter-owner-reference.json'
  with { type: 'json' };

const fixture = '/?fixture=table-filter-owner&profile=';
test.use({ viewport: source.reference.viewport, locale: 'en-US' });

/** Applies the selected criterion, or uses the public custom panel reset action. */
async function choose(page: Page, column: string, option: string) {
  const name = 'Filter: ' + column;
  await page.getByRole('button', { name, exact: true }).click();
  const dialog = page.getByRole('dialog', { name, exact: true });
  if (option === 'Clear and close') {
    await dialog.getByRole('button', { name: option, exact: true }).click();
    return;
  }

  await dialog.getByRole('radio', { name: option, exact: true }).check();
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click();
}

/** Reads the committed rows and pager state alongside the callbacks for all actions so far. */
function snapshot(root: Locator) {
  return root.evaluate(node => ({
    mounted: Boolean(node.querySelector('.ant-table-wrapper')),
    pages: [...node.querySelectorAll('.ant-pagination [aria-current="page"]')]
      .map(element => element.textContent),
    rows: [...node.querySelectorAll('tbody tr[data-row-key]')]
      .map(element => element.getAttribute('data-row-key')),
    callbacks: JSON.parse(node.querySelector('#filter-owner-events')?.textContent ?? '[]')
  }));
}

/** The Svelte event includes active criteria only. The raw reference also has null keys. */
function activeCriteriaTrace(callbacks: unknown[][]) {
  return callbacks.map(event => {
    if (event[0] !== 'table') return event;

    const criteria = Object.entries(event[6] ?? {}).filter(([, values]) => values !== null);
    return [...event.slice(0, 6), Object.fromEntries(criteria), ...event.slice(7)];
  });
}

for (const { profile, initial, frames, errors } of source.cases) {
  test('Table retains a filter request during ' + profile, async ({ page }) => {
    await page.goto(fixture + profile);
    const root = page.locator('#table-filter-owner-fixture');
    await expect.poll(() => snapshot(root)).toEqual(initial);
    expect(errors).toEqual([]);
    const callbacks: unknown[][] = [];

    for (const { column, option, callbacks: next, ...state } of frames) {
      await choose(page, column, option);
      callbacks.push(...activeCriteriaTrace(next));
      await expect.poll(() => snapshot(root)).toEqual({ ...state, callbacks });
    }

    if (profile.includes('remove-')) {
      await expect(page.getByRole('dialog', { name: 'Filter: Score', exact: true })).toHaveCount(0);
      await expect(root.locator('#filter-owner-state'))
        .toHaveText(profile === 'remove-on-close' ? '2:null' : '1:null');
    }
  });
}

for (const [profile, counterpart, ownerState] of [
  ['replace-in-filters', 'replace-on-page', '1:{"score":["odd"],"group":["keep"]}'],
  ['remove-in-filters', 'remove-on-page', '2:{"score":["odd"],"group":["keep"]}'],
  ['remove-in-current', 'remove-on-page', '1:null'],
  ['reject-filter-binding', 'keep-owner', '1:{"score":["even"],"group":["keep"]}']
]) {
  test('Table publishes the requested filter through ' + profile, async ({ page }) => {
    const original = source.cases.find(entry => entry.profile === counterpart);
    if (!original) throw new Error('Missing the corresponding filter action');
    await page.goto(fixture + profile);
    const root = page.locator('#table-filter-owner-fixture');
    await expect.poll(() => snapshot(root)).toEqual(original.initial);

    const { column, option, callbacks, ...state } = original.frames[0];
    await choose(page, column, option);

    await expect.poll(() => snapshot(root)).toEqual({ ...state, callbacks });
    await expect(root.locator('#filter-owner-state')).toHaveText(ownerState);
  });
}
