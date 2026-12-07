import reference from '../../reference/ant-design-global-holder-render-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeHolderRender, settleHolder } from './global-holder-render-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

test.beforeEach(async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/global-holder-render.client.ts' });
});

test('matches React computed holders and releases handles whose dialog was omitted', async ({ page }) => {
  const expected = {
    ...reference.result,
    // Нативная кнопка в loading остаётся disabled и использует его фон.
    pending: { ...reference.result.pending, accent: 'rgba(0, 0, 0, 0.04)' }
  };
  expect(await observeHolderRender(page)).toEqual(expected);
  await expect(page.locator('[data-ant-modal-static-host]')).toHaveCount(0);

  const trace = page.locator('#holder-trace');
  const closed = await trace.textContent();
  await page.locator('#holder-revive').dispatchEvent('click');
  await settleHolder(page);
  await expect(trace).toHaveText(closed ?? '');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('renders sibling zero in the hidden context and opens the original in its portal', async ({ page }) => {
  await page.locator('#holder-start').click();
  const host = page.locator('[data-ant-modal-static-host]');
  const dialog = page.locator('body > dialog[open]');

  await expect(host).toHaveText('0');
  await expect(host).toBeHidden();
  await expect(dialog.getByRole('button', { name: 'Scoped OK' })).toBeFocused();
});
