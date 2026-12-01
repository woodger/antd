import { test, expect } from '../test';
import reference from '../fixtures/ant-design-tree-select-style-reference.json' with { type: 'json' };

/** Reads the DOM styles after TreeSelect has placed the popup and applied its slots. */
function readTreeSelectStyles({ keys, selectors }: {
  keys: Record<string, readonly string[]>;
  selectors: Record<string, string>;
}) {
  return Object.fromEntries(Object.entries(keys).map(([slot, properties]) => {
    const selector = selectors[slot];
    if (!selector) throw new Error('Missing measured selector: ' + slot);

    const node = document.querySelector<HTMLElement>(selector);
    if (!node) return [slot, null];

    const entries = properties.map(key => [key, node.style.getPropertyValue(key)]);
    return [slot, Object.fromEntries(entries.filter(([, value]) => value !== ''))];
  }));
}

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce' });

test('TreeSelect CSS objects separate field and popup styles', async ({ page }) => {
  await page.goto('/?fixture=tree-select-style');
  const editor = page.locator('input.probe-input');
  const popup = page.locator(reference.selectors.popup);
  const tag = page.locator(reference.selectors.tag);
  const phase = page.getByLabel('TreeSelect style phase', { exact: true });
  const { keys, selectors } = reference;

  await editor.focus();
  await expect(popup).toBeVisible();
  const originalEditor = await editor.elementHandle();
  const originalPopup = await popup.elementHandle();

  for (const [index, frame] of reference.frames.entries()) {
    if (index > 0) await phase.selectOption(String(index));

    await expect.poll(() => page.evaluate(readTreeSelectStyles, { keys, selectors })).toEqual(frame);
    await expect(editor).toBeFocused();
    await expect(tag).toContainText('Zone');
    expect(await editor.evaluate((node, before) => node === before, originalEditor)).toBe(true);
    expect(await popup.evaluate((node, before) => node === before, originalPopup)).toBe(true);
  }

  await originalEditor?.dispose();
  await originalPopup?.dispose();
});
