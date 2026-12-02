import type { Locator } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-table-sort-owner-reference.json'
  with { type: 'json' };

test.use({ viewport: source.reference.viewport, locale: 'en-US' });

/** Reads the accepted order, visible page, and reported requests through the fixture DOM. */
function snapshot(root: Locator) {
  return root.evaluate(node => {
    const header = node.querySelector('th.ant-table-column-has-sorters');
    const events = node.querySelector('#sort-owner-events');

    return {
      mounted: Boolean(node.querySelector('.ant-table-wrapper')),
      order: header?.getAttribute('aria-sort') ?? null,
      pages: [...node.querySelectorAll('.ant-pagination-item-active')]
        .map(element => element.textContent),
      rows: [...node.querySelectorAll('tbody tr[data-row-key]')]
        .map(element => element.getAttribute('data-row-key')),
      callbacks: JSON.parse(events?.textContent ?? '[]')
    };
  });
}

for (const { profile, initial, frames, errors } of source.cases) {
  test('Table retains the requested sort during ' + profile, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/?fixture=table-sort-owner&profile=' + profile);
    const root = page.locator('#table-sort-owner-fixture');
    const sorter = root.getByRole('button', { name: 'Rank', exact: true });
    await expect.poll(() => snapshot(root)).toEqual(initial);

    const callbacks: unknown[] = [];
    for (const { action, callbacks: next, ...state } of frames) {
      if (action === 'click') {
        await sorter.click();
      }
      else {
        await sorter.press(action);
        await expect(sorter).toBeFocused();
      }

      callbacks.push(...next);
      await expect.poll(() => snapshot(root)).toEqual({ ...state, callbacks });
    }

    if (profile === 'tooltip-remove') {
      await expect(root.locator('#sort-owner-order')).toHaveText('none');
    }
  });
}
