import { expect, test } from '../test';
import source from '../fixtures/ant-design-dropdown-css-object-reference.json' with { type: 'json' };

/** Reads the inline declarations for the Dropdown surface and its Menu levels. */
function readDropdownStyles(slots: typeof source.slots) {
  const declarations: Record<string, Record<string, string> | null> = {};

  for (const [key, { selector, properties }] of Object.entries(slots)) {
    const node = document.querySelector<HTMLElement>(selector);
    if (!node) {
      declarations[key] = null;
      continue;
    }

    const entries = properties.map(property => [property, node.style.getPropertyValue(property)]);
    declarations[key] = Object.fromEntries(entries.filter(([, value]) => value !== ''));
  }

  return declarations;
}

test.use({ viewport: source.reference.viewport, reducedMotion: 'reduce' });

test('Dropdown forwards CSS objects and clears to every Menu level', async ({ page }) => {
  await page.goto('/?fixture=dropdown-css-object');
  const child = page.locator(source.slots.child.selector);
  const popup = page.locator(source.slots.root.selector);
  const phase = page.getByLabel('Dropdown style phase');
  await child.focus();
  const previousChild = await child.elementHandle();
  const previousPopup = await popup.elementHandle();

  for (const [index, frame] of source.frames.entries()) {
    if (index > 0) await phase.selectOption(String(index));

    await expect.poll(() => page.evaluate(readDropdownStyles, source.slots))
      .toEqual(frame.declarations);
    // The native popup keeps focus and DOM through the source's replacement frame.
    await expect(child).toBeFocused();
    await expect(child).toHaveClass(/ant-dropdown-menu-item-selected/);
    expect(await child.evaluate((node, previous) => node === previous, previousChild)).toBe(true);
    expect(await popup.evaluate((node, previous) => node === previous, previousPopup)).toBe(true);
  }

  await previousChild?.dispose();
  await previousPopup?.dispose();
});
