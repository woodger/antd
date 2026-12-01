import { expect, test } from '../test';
import reference from '../fixtures/ant-design-cascader-field-values-reference.json' with { type: 'json' };

test.use({ viewport: reference.reference.viewport });

for (const entry of reference.cases) {
  test(`Cascader preserves the Source value field for ${entry.name}`, async ({ page }) => {
    const search = new URLSearchParams({ fixture: 'cascader-field-values', profile: entry.name });
    await page.goto(`/?${search}`);

    const fixture = page.locator('#cascader-field-values-fixture');
    const events = fixture.locator('#cascader-field-events');
    const input = fixture.getByRole('combobox');
    const visiblePopup = page.locator('.ant-cascader-dropdown:visible');
    const rows = entry.popup ? visiblePopup : fixture;
    const selection = fixture.locator('.ant-select-content');

    if (entry.popup) {
      await expect(selection).toHaveText(entry.initial.text ?? '');
    }
    if (entry.name === 'nullable-default') {
      await expect(rows.getByRole('menuitemcheckbox', { name: 'No assigned value', exact: true }))
        .toHaveAttribute('aria-checked', 'true');
    }
    await expect(events).toHaveText(JSON.stringify(entry.initial.events));

    for (const frame of entry.frames) {
      if (entry.popup) {
        await input.click();
      }

      for (const name of frame.rows ?? []) {
        await rows.getByRole('menuitemcheckbox', { name, exact: true }).click();
      }
      if ('check' in frame && frame.check) {
        const row = rows.getByRole('menuitemcheckbox', { name: frame.check, exact: true });
        await row.locator('[data-ant-cascader-checkbox]').click();
      }

      await expect(events).toHaveText(JSON.stringify(frame.events));
      if (entry.popup) {
        await expect(selection).toHaveText(frame.text ?? '');
        await expect(visiblePopup).toHaveCount(0);
        await expect(input).toBeFocused();
      }
    }
  });
}
