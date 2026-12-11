import type { Page } from '@playwright/test';
import observation from '../../reference/ant-design-cascader-mode-observation.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

interface PathView {
  open: boolean;
  active: string[];
  changes: unknown[];
}

/** Checks the rendered columns and the active descendant exposed to keyboard users. */
async function expectPath(page: Page, view: PathView) {
  const editor = page.locator('#cascader-mode-fixture').getByRole('combobox');
  const options = page.locator('.ant-cascader-dropdown:popover-open .ant-cascader-menu-item-active'
    + ' .ant-cascader-menu-item-content');

  await expect(editor).toHaveAttribute('aria-expanded', String(view.open));
  if (view.active.length) {
    await expect(options).toHaveText(view.active);
    await expect.poll(() => editor.evaluate(input => {
      const activeId = input.getAttribute('aria-activedescendant');
      const activeOption = activeId ? input.ownerDocument.getElementById(activeId) : null;
      return activeOption?.textContent.trim();
    })).toBe(view.active.at(-1));
  }
  else {
    await expect(options).toHaveCount(0);
    await expect(editor).not.toHaveAttribute('aria-activedescendant');
  }
  await expect(page.getByLabel('Cascader mode changes')).toHaveText(JSON.stringify(view.changes));
}

for (const { profile, before, multiple, single, confirmed } of observation.cases) {
  test(`Cascader restores the active branch for ${profile}`, async ({ page }) => {
    await page.goto('/?fixture=cascader-mode&profile=' + profile);
    const selector = page.locator('#cascader-mode-fixture .ant-select');
    const editor = selector.getByRole('combobox');
    const mode = page.locator('#switch-cascader-mode');
    const popup = page.locator('.ant-cascader-dropdown:popover-open');

    await selector.click({ position: { x: 100, y: 15 } });
    await expectPath(page, before);

    await mode.evaluate((button: HTMLButtonElement) => button.click());
    await popup.getByText('South', { exact: true }).click();
    if (profile === 'selected-path') await popup.getByText('West', { exact: true }).click();
    await expectPath(page, multiple);

    await mode.evaluate((button: HTMLButtonElement) => button.click());
    await expectPath(page, single);

    if (confirmed) {
      await editor.press('Enter');
      await expectPath(page, confirmed);
      await expect(editor).toBeFocused();
    }
  });
}
