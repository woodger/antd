import { expect, test } from '../test';
import source from '../fixtures/ant-design-steps-css-object-reference.json' with { type: 'json' };

/** Reads authored inline CSS from the root and all the semantic slots of the first step. */
function readStepsStyles(slots: typeof source.slots) {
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

test('Steps keeps CSS object layers and focus when authored styles change', async ({ page }) => {
  await page.goto('/?fixture=steps-css-object');
  const root = page.locator(source.slots.root.selector);
  const item = page.locator(source.slots.item.selector);
  const trigger = item.getByRole('button');
  const icon = page.locator(source.slots.icon.selector);
  const phase = page.getByLabel('Steps style phase');
  await trigger.focus();
  const previousRoot = await root.elementHandle();
  const previousItem = await item.elementHandle();
  const previousIcon = await icon.elementHandle();

  for (const [index, frame] of source.frames.entries()) {
    if (index > 0) await phase.selectOption(String(index));

    await expect.poll(() => page.evaluate(readStepsStyles, source.slots)).toEqual(frame.declarations);
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-current', 'step');
    expect(await root.evaluate((node, previous) => node === previous, previousRoot)).toBe(true);
    expect(await item.evaluate((node, previous) => node === previous, previousItem)).toBe(true);
    expect(await icon.evaluate((node, previous) => node === previous, previousIcon)).toBe(true);
  }

  const second = root.getByRole('button', { name: 'Second', exact: true });
  await second.focus();
  await second.press('Enter');
  await expect(second).toHaveAttribute('aria-current', 'step');
  await expect(second).toBeFocused();

  await previousRoot?.dispose();
  await previousItem?.dispose();
  await previousIcon?.dispose();
});
