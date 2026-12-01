import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-pagination-content-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads authored captions and the draft associated with the original quick-jump input. */
function readFrame(root: Locator, original: ElementHandle[]) {
  return root.evaluate((node, original) => {
    const quick = node.querySelector<HTMLInputElement>(
      '.ant-pagination-options-quick-jumper input'
    );
    const mark = node.querySelector('[data-go-mark]');
    const parts = ['prev', 'next', 'jump-prev', 'jump-next'];

    return {
      icons: parts.map(part => node.querySelector('.ant-pagination-' + part)?.textContent ?? null),
      confirm: mark?.parentElement?.textContent,
      draft: [quick?.value, quick?.selectionStart, quick?.selectionEnd],
      focused: document.activeElement === quick,
      same: [quick === original[0], mark === original[1]]
    };
  }, original);
}

for (const { simple, direction, frames, beforeConfirm, afterConfirm } of reference.cases) {
  test('matches structured Pagination controls in ' + direction, async ({ page }) => {
    const path = '/select-components-hydration.html' + (simple ? '?simple' : '');
    await page.goto(path);
    await page.addScriptTag({ type: 'module', url: '/pagination-content.client.ts' });
    const root = page.getByRole('navigation');
    const quick = root.locator('.ant-pagination-options-quick-jumper input');
    const mark = root.locator('[data-go-mark]');
    const original = await Promise.all([quick.elementHandle(), mark.elementHandle()]);
    await quick.fill('12');
    await quick.evaluate((input: HTMLInputElement) => input.setSelectionRange(0, 1));

    await expect.poll(() => readFrame(root, original)).toEqual(frames[0]);
    await setStylePhase(page, 1);
    await expect.poll(() => readFrame(root, original)).toEqual(frames[1]);

    await quick.blur();
    await expect(quick).toHaveValue(beforeConfirm.draft);
    await expect(page.locator('#probe-events')).toHaveText(JSON.stringify(beforeConfirm.events));
    await root.getByRole('button', { name: frames[1].confirm, exact: true }).click();

    await expect(quick).toHaveValue(afterConfirm.draft);
    await expect(page.locator('#probe-events')).toHaveText(JSON.stringify(afterConfirm.events));
    if (simple) {
      await expect(root.locator('li.ant-pagination-simple-pager input')).toHaveValue('12');
    }
    else {
      await expect(root.locator('[aria-current="page"]')).toHaveText('12');
    }
  });
}
