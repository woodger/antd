import type { ElementHandle, Page } from '@playwright/test';
import reference from './fixtures/ant-design-selection-control-content-reference.json'
  with { type: 'json' };
import { setStylePhase } from './style/css-object-probe';
import { expect, test } from './test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

const ids = ['single', 'check', 'advanced', 'status'];

/** Reads the semantic labels and records whether the original native inputs stay in place. */
function readFrame(page: Page, original: ElementHandle[]) {
  return page.evaluate(({ ids, original }) => {
    const [single, check, radio, status] = ids.map(id => document.getElementById(id));
    const labels = [
      single?.closest('label')?.querySelector('.ant-checkbox-label'),
      check?.closest('label')?.querySelector('.ant-checkbox-label'),
      radio?.closest('label')?.querySelector('.ant-radio-button-label'),
      status?.querySelector('.ant-switch-inner-checked'),
      status?.querySelector('.ant-switch-inner-unchecked')
    ];

    return {
      labels: labels.map(node => node?.textContent),
      title: check?.closest('[title]')?.getAttribute('title'),
      focused: document.activeElement === check,
      same: [single, check, radio, status].map((node, index) => node === original[index])
    };
  }, { ids, original });
}

for (const { direction, frames, activation } of reference.cases) {
  test('matches the source selection labels and keyboard callbacks in ' + direction,
    async ({ page }) => {
      await page.goto('/select-components-hydration.html?direction=' + direction);
      await page.addScriptTag({ type: 'module', url: '/selection-control-content.client.ts' });
      const original = await Promise.all(ids.map(id => page.locator('#' + id).elementHandle()));
      await expect(page.getByRole('checkbox', { name: '0', exact: true })).toBeVisible();
      await page.getByRole('checkbox', { name: 'Review First 0', exact: true }).focus();

      await expect.poll(() => readFrame(page, original)).toEqual(frames[0]);
      await setStylePhase(page, 1);
      await expect(page.getByRole('checkbox', { name: 'Review Second 0', exact: true }))
        .toBeFocused();
      await expect.poll(() => readFrame(page, original)).toEqual(frames[1]);

      await page.keyboard.press('Space');
      await page.getByRole('radio', { name: 'Advanced Second 0', exact: true }).press('Space');
      const status = page.getByRole('switch', { name: 'Notifications', exact: true });
      await status.press('Enter');

      await expect(status).toBeFocused();
      await expect(status).toHaveAttribute('aria-checked', activation.checked);
      await expect(page.locator('#probe-events')).toHaveText(activation.events);
      const formData = await page.locator('#probe-selection').evaluate((form: HTMLFormElement) => {
        const data = new FormData(form);
        return Array.from(data);
      });
      expect(formData).toEqual(activation.data);
    }
  );
}
