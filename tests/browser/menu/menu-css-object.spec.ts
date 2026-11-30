import { expect, test } from '../test';
import source from '../fixtures/ant-design-menu-css-object-reference.json' with { type: 'json' };

/** Reads the CSS declarations authored on the actual menu rows and popup nodes. */
function readMenuStyles(slots: typeof source.slots) {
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

const viewportLimitedSlots = {
  ...source.slots,
  popup: {
    ...source.slots.popup,
    properties: source.slots.popup.properties.filter(property => property !== 'max-width')
  }
};

test.use({ viewport: source.reference.viewport, reducedMotion: 'reduce' });

test('Menu preserves CSS object precedence when an open submenu updates', async ({ page }) => {
  await page.goto('/?fixture=menu-css-object');
  const child = page.locator(source.slots.child.selector);
  const popup = page.locator(source.slots.popup.selector);
  const phase = page.getByLabel('Menu style phase');
  await child.focus();
  const previousChild = await child.elementHandle();
  const previousPopup = await popup.elementHandle();

  for (const [index, frame] of source.frames.entries()) {
    if (index > 0) await phase.selectOption(String(index));

    const usesViewportLimit = frame.declarations.popup['max-width'] === undefined;
    if (usesViewportLimit) {
      // The native popup restores its viewport limit after clearing the authored width.
      await expect(popup).toHaveCSS('max-width', '1104px');
    }

    const slots = usesViewportLimit ? viewportLimitedSlots : source.slots;
    await expect.poll(() => page.evaluate(readMenuStyles, slots)).toEqual(frame.declarations);
    await expect(child).toBeFocused();
    await expect(child).toHaveClass(/ant-menu-item-selected/);
    expect(await child.evaluate((node, previous) => node === previous, previousChild)).toBe(true);
    expect(await popup.evaluate((node, previous) => node === previous, previousPopup)).toBe(true);
  }

  await previousChild?.dispose();
  await previousPopup?.dispose();
});
