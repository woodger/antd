import { expect, test } from '../test';
import reference from '../fixtures/ant-design-pagination-size-changer-reference.json' with { type: 'json' };

test.use({ viewport: reference.reference.viewport });

for (const entry of reference.cases) {
  test(`Pagination reports the selected size option in ${entry.sample.name} Select`, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'pagination-size-changer',
      profile: entry.sample.name
    });
    await page.goto(`/?${query}`);
    const fixture = page.locator('#pagination-size-changer-fixture');
    const input = fixture.getByRole('combobox', { name: 'Choose grouped page size', exact: true });
    const selection = fixture.locator('.ant-select-content');
    const current = fixture.locator('[aria-current="page"]');
    const events = fixture.locator('#pagination-size-events');
    const expectedEvents: unknown[] = [...entry.initial.events];

    await expect(selection).toHaveText(entry.initial.text);
    await expect(current).toHaveText(entry.initial.page);
    await expect(events).toHaveText(JSON.stringify(expectedEvents));
    expect(await input.evaluate(node => node === document.activeElement)).toBe(entry.initial.focused);

    for (const frame of entry.frames) {
      await input.click();
      await page.getByRole('option', { name: frame.label, exact: true }).click();

      // The Svelte binding callback runs after the page update and before Select.onChange.
      const next = frame.events.slice();
      const selectIndex = next.findIndex(event => event[0] === 'select');
      next.splice(selectIndex < 0 ? next.length : selectIndex, 0, ['value', frame.size]);
      expectedEvents.push(...next);

      await expect(events).toHaveText(JSON.stringify(expectedEvents));
      await expect(selection).toHaveText(frame.text);
      await expect(current).toHaveText(frame.page);
      await expect.poll(() => input.evaluate(node => node === document.activeElement))
        .toBe(frame.focused);
      await expect(input).toHaveAttribute('aria-expanded', 'false');
    }
  });
}

test('clearing the native size editor keeps the page size and skips size callbacks', async ({ page }) => {
  await page.goto('/?fixture=pagination-size-changer');
  const fixture = page.locator('#pagination-size-changer-fixture');
  const input = fixture.getByRole('combobox', { name: 'Choose grouped page size', exact: true });
  const editor = fixture.locator('.ant-select');
  await editor.hover();
  await editor.getByRole('button', { name: 'Clear', exact: true }).click();

  await expect(editor.locator('.ant-select-content')).toHaveText('Ten rows');
  await expect(fixture.locator('[aria-current="page"]')).toHaveText('2');
  await expect(fixture.locator('#pagination-size-events')).toHaveText('[]');
  await expect(input).toBeFocused();
});
