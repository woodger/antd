import reference from '../../reference/ant-design-picker-placeholder.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ locale: 'en-US', timezoneId: 'UTC' });

for (const { id, initial, update } of reference.cases) {
  test(`Picker uses the React placeholder fallback for ${id}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?sample=${id}`);
    await page.addScriptTag({ type: 'module', url: '/picker-placeholder.client.ts' });
    const fields = page.locator('#placeholder-fields input');
    const read = () => fields.evaluateAll(
      inputs => inputs.map(input => input.getAttribute('placeholder'))
    );

    await expect.poll(read).toEqual(initial);
    if (!update) {
      return;
    }

    const end = fields.last();
    const original = await end.elementHandle();
    await end.focus();
    await page.getByRole('button', { name: 'Update locale', exact: true }).dispatchEvent('click');

    await expect.poll(read).toEqual(update);
    await expect(end).toBeFocused();
    expect(await end.evaluate((node, previous) => node === previous, original)).toBe(true);
    await original?.dispose();
  });
}
