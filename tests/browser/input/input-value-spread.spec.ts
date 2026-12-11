import { expect, test } from '../test';

for (const field of ['input', 'textarea', 'password', 'search']) {
  test(`Input retains a local draft when the owner spreads updated props (${field})`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'input-value-spread', field });
    await page.goto(`/?${query}`);
    const editor = page.getByLabel('Local draft', { exact: true });
    await expect(editor).toHaveValue('first');
    await editor.fill('edited draft');
    await editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement) => {
      node.setSelectionRange(1, 4);
    });
    const original = await editor.elementHandle();

    await page.getByRole('button', { name: 'Change width', exact: true }).click();

    await expect(page.locator('.draft-control')).toHaveCSS('width', '220px');
    await expect(editor).toHaveValue('edited draft');
    await expect(editor).toBeFocused();
    const retained = await editor.evaluate((node, before) => node === before, original);
    expect(retained).toBe(true);
    const selection = await editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement) => [
      node.selectionStart, node.selectionEnd
    ]);
    expect(selection).toEqual([1, 4]);
    await original.dispose();
  });

  test(`Input follows bound reset and rejected edits (${field})`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'input-value-spread', field });
    await page.goto(`/?${query}`);
    const bound = page.getByLabel('Bound draft', { exact: true });
    const rejected = page.getByLabel('Rejected draft', { exact: true });
    await expect(bound).toHaveValue('owner draft');

    const reset = page.getByRole('button', { name: 'Reset bound draft', exact: true });
    await reset.click();
    await expect(bound).toHaveValue('');

    await bound.fill('accepted');
    await expect(bound).toHaveValue('accepted');
    await reset.click();
    await expect(bound).toHaveValue('');

    await rejected.fill('rejected');

    await expect(rejected).toHaveValue('');
  });
}
