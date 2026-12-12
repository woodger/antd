import { expect, test } from './test';
import { closeDescriptionCases } from './fixtures/close-description-cases';
import reference from '../reference/ant-design-close-description-reference.json' with { type: 'json' };

for (const { component, frames } of reference.cases) {
  test(`${component} updates the focused close button's name and description`, async ({ page }) => {
    expect(frames).toHaveLength(closeDescriptionCases.length);
    await page.goto(`/?fixture=close-description&component=${component}`);
    const fixture = page.locator('#close-description-fixture');
    const close = page.locator(`[data-ant-${component.toLowerCase()}-close]`);
    await close.focus();
    const original = await close.elementHandle();

    for (const [index, { attributes, control }] of frames.entries()) {
      if (index) await page.locator('#advance-close').dispatchEvent('click');
      await expect(fixture).toHaveAttribute('data-frame', String(index));

      expect(await close.evaluate((node, first) => node === first, original)).toBe(true);
      await expect(close).toBeFocused();
      expect(control.role).toBe('button');
      await expect(close).toHaveRole('button');
      await expect(close).toHaveAccessibleName(control.name);

      // A native Tag without an explicit description associates the control with its content.
      const fallback = component === 'Tag' && !('aria-description' in attributes);
      await expect(close).toHaveAccessibleDescription(fallback ? 'Draft' : control.description);
      for (const [name, value] of Object.entries(attributes)) {
        if (fallback && name === 'role') {
          await expect(close).not.toHaveAttribute('role');
          continue;
        }
        await expect(close).toHaveAttribute(name, value);
      }
      if (!('aria-description' in attributes)) {
        await expect(close).not.toHaveAttribute('aria-description');
        await expect(close).not.toHaveAttribute('aria-braillelabel');
        await expect(close).not.toHaveAttribute('aria-brailleroledescription');
      }
    }
  });
}
