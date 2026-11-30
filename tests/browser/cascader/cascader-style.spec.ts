import { test, expect } from '../test';
import reference from '../fixtures/ant-design-cascader-style-reference.json' with { type: 'json' };

/** Reads the inline declarations on the current trigger, tag, and popup slots. */
function readStyles(keys: typeof reference.keys) {
  return Object.fromEntries(Object.entries(keys).map(([slot, properties]) => {
    const node = document.querySelector<HTMLElement>('.probe-' + slot);
    if (!node) return [slot, null];

    const entries = properties.map(key => [key, node.style.getPropertyValue(key)]);
    return [slot, Object.fromEntries(entries.filter(([, value]) => value !== ''))];
  }));
}

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce' });

test('Cascader CSS objects follow source control merges and popup slot replacement', async ({ page }) => {
  await page.goto('/?fixture=cascader-style');
  const editor = page.locator('input.probe-input');
  const phase = page.getByLabel('Cascader style phase', { exact: true });
  await editor.focus();
  const original = await editor.elementHandle();

  for (const [index, frame] of reference.frames.entries()) {
    if (index > 0) await phase.selectOption(String(index));

    await expect.poll(() => page.evaluate(readStyles, reference.keys)).toEqual(frame);
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
  }
  await original?.dispose();
});
